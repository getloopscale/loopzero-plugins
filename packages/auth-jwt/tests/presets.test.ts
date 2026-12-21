/**
 * What each preset checks and maps, with tokens shaped like the provider documents them and signed
 * by a local key: the key set URL is pointed at a loopback JWKS, everything else is the preset's.
 * This proves the preset's own rules, not that the provider issues such tokens (README).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  auth0,
  clerk,
  cognito,
  defineJwtAuth,
  firebase,
  JwtRejectedError,
  okta,
  supabase,
  workos,
  type JwtAuthOptions,
} from '../src/index.js'
import { serveJwks, sign, signingKey, type JwksServer, type SigningKey } from './jwks-server.js'

let rsa: SigningKey
let ec: SigningKey
let jwks: JwksServer

beforeAll(async () => {
  rsa = await signingKey('rsa-1', 'RS256')
  ec = await signingKey('ec-1', 'ES256')
  jwks = await serveJwks([rsa.publicJwk, ec.publicJwk])
})

afterAll(async () => {
  await jwks.close()
})

const local = (preset: JwtAuthOptions) =>
  defineJwtAuth({ ...preset, jwksUrl: jwks.url, onReject: () => undefined })

async function reasonOf(promise: Promise<unknown>): Promise<string> {
  const error = await promise.catch((e: unknown) => e)
  expect(error).toBeInstanceOf(JwtRejectedError)
  return (error as JwtRejectedError).reason
}

describe('auth0', () => {
  const preset = auth0({ domain: 'https://acme.us.auth0.com/', audience: 'https://api.acme.test' })

  it('builds the issuer with a trailing slash and the key set from the domain', () => {
    expect(preset.issuer).toBe('https://acme.us.auth0.com/')
    expect(preset.jwksUrl).toBe('https://acme.us.auth0.com/.well-known/jwks.json')
  })

  it('maps org_id to the tenant and merges scope with permissions', async () => {
    const token = await sign(
      rsa,
      { sub: 'auth0|1', org_id: 'org_9', scope: 'read:a', permissions: ['write:b'] },
      { issuer: preset.issuer, audience: 'https://api.acme.test' },
    )

    expect(await local(preset).verify(token)).toMatchObject({
      tenant: 'org_9',
      scopes: ['read:a', 'write:b'],
    })
  })

  it('refuses an ES256 token, which Auth0 does not issue', async () => {
    const token = await sign(
      ec,
      { sub: 'auth0|1' },
      { issuer: preset.issuer, audience: 'https://api.acme.test' },
    )

    expect(await reasonOf(local(preset).verify(token))).toBe('algorithm_not_allowed')
  })
})

describe('clerk', () => {
  const preset = clerk({
    frontendApiUrl: 'https://clean-mayfly-62.clerk.accounts.dev/',
    authorizedParties: ['https://app.acme.test'],
  })
  const issuer = 'https://clean-mayfly-62.clerk.accounts.dev'

  it('admits a token without aud whose azp is an authorized party, and maps the organization', async () => {
    const token = await sign(
      rsa,
      {
        sub: 'user_1',
        azp: 'https://app.acme.test',
        o: { id: 'org_1', rol: 'admin', per: 'read,write' },
      },
      { issuer },
    )

    expect(preset.issuer).toBe(issuer)
    expect(await local(preset).verify(token)).toMatchObject({
      tenant: 'org_1',
      roles: ['admin'],
      scopes: ['read', 'write'],
    })
  })

  it('admits a token with no azp, as Clerk documents', async () => {
    const token = await sign(rsa, { sub: 'user_1' }, { issuer })

    expect(await local(preset).verify(token)).toMatchObject({ roles: [], scopes: [] })
  })

  it('refuses a token minted for another origin', async () => {
    const token = await sign(rsa, { sub: 'user_1', azp: 'https://evil.test' }, { issuer })

    expect(await reasonOf(local(preset).verify(token))).toBe('claim_invalid')
  })
})

describe('supabase', () => {
  const preset = supabase({ url: 'https://abc.supabase.co/' })

  it('expects aud authenticated and maps no roles from the Postgres role claim', async () => {
    const token = await sign(
      ec,
      { sub: 'uuid-1', role: 'authenticated', roles: ['x'] },
      {
        issuer: 'https://abc.supabase.co/auth/v1',
        audience: 'authenticated',
      },
    )

    expect(preset.jwksUrl).toBe('https://abc.supabase.co/auth/v1/.well-known/jwks.json')
    expect((await local(preset).verify(token)).roles).toEqual([])
  })
})

describe('firebase', () => {
  const preset = firebase({ projectId: 'acme-prod' })

  it('expects the project as audience and maps the Identity Platform tenant', async () => {
    const token = await sign(
      rsa,
      {
        sub: 'uid-1',
        auth_time: Math.floor(Date.now() / 1000) - 60,
        firebase: { tenant: 'tenant-7' },
      },
      {
        issuer: 'https://securetoken.google.com/acme-prod',
        audience: 'acme-prod',
      },
    )

    expect(await local(preset).verify(token)).toMatchObject({ id: 'uid-1', tenant: 'tenant-7' })
  })

  it('refuses a token for another project', async () => {
    const token = await sign(
      rsa,
      { sub: 'uid-1' },
      {
        issuer: 'https://securetoken.google.com/acme-prod',
        audience: 'acme-dev',
      },
    )

    expect(await reasonOf(local(preset).verify(token))).toBe('wrong_audience')
  })

  it.each([
    ['in the future', { auth_time: Math.floor(Date.now() / 1000) + 3600 }],
    ['missing', {}],
  ])('refuses a token whose auth_time is %s, as Firebase documents', async (_name, claims) => {
    const token = await sign(
      rsa,
      { sub: 'uid-1', ...claims },
      { issuer: 'https://securetoken.google.com/acme-prod', audience: 'acme-prod' },
    )

    expect(await reasonOf(local(preset).verify(token))).toBe('claim_invalid')
  })
})

describe('workos', () => {
  const preset = workos({ clientId: 'client_1' })
  const issuer = 'https://api.workos.com/user_management/client_1'

  it('checks client_id and maps organization, roles and permissions', async () => {
    const token = await sign(
      rsa,
      {
        sub: 'user_1',
        client_id: 'client_1',
        org_id: 'org_1',
        roles: ['admin', 'member'],
        permissions: ['videos:create'],
      },
      { issuer },
    )

    expect(await local(preset).verify(token)).toMatchObject({
      tenant: 'org_1',
      roles: ['admin', 'member'],
      scopes: ['videos:create'],
    })
  })

  it('falls back to the single role claim', async () => {
    const token = await sign(
      rsa,
      { sub: 'user_1', client_id: 'client_1', role: 'member' },
      { issuer },
    )

    expect((await local(preset).verify(token)).roles).toEqual(['member'])
  })

  it('refuses a token issued to another client', async () => {
    const token = await sign(rsa, { sub: 'user_1', client_id: 'client_2' }, { issuer })

    expect(await reasonOf(local(preset).verify(token))).toBe('claim_invalid')
  })
})

describe('okta', () => {
  const preset = okta({ issuer: 'https://acme.okta.com/oauth2/default/' })

  it('expects api://default, reads scp as an array and groups as roles', async () => {
    const token = await sign(
      rsa,
      { sub: 'u1', scp: ['openid', 'agents:run'], groups: ['Everyone'] },
      {
        issuer: 'https://acme.okta.com/oauth2/default',
        audience: 'api://default',
      },
    )

    expect(preset.jwksUrl).toBe('https://acme.okta.com/oauth2/default/v1/keys')
    expect(await local(preset).verify(token)).toMatchObject({
      scopes: ['openid', 'agents:run'],
      roles: ['Everyone'],
    })
  })
})

describe('cognito', () => {
  const issuer = 'https://cognito-idp.us-east-1.amazonaws.com/us-east-1_abc'

  it('admits an access token for this client and maps cognito:groups to roles', async () => {
    const preset = cognito({ region: 'us-east-1', userPoolId: 'us-east-1_abc', clientId: 'app-1' })
    const token = await sign(
      rsa,
      {
        sub: 's1',
        token_use: 'access',
        client_id: 'app-1',
        scope: 'aws.cognito.signin.user.admin',
        'cognito:groups': ['admins'],
      },
      { issuer },
    )

    expect(await local(preset).verify(token)).toMatchObject({
      roles: ['admins'],
      scopes: ['aws.cognito.signin.user.admin'],
    })
  })

  it('refuses an ID token where an access token is expected', async () => {
    const preset = cognito({ region: 'us-east-1', userPoolId: 'us-east-1_abc', clientId: 'app-1' })
    const token = await sign(rsa, { sub: 's1', token_use: 'id', client_id: 'app-1' }, { issuer })

    expect(await reasonOf(local(preset).verify(token))).toBe('claim_invalid')
  })

  it('checks aud on an ID token', async () => {
    const preset = cognito({
      region: 'us-east-1',
      userPoolId: 'us-east-1_abc',
      clientId: 'app-1',
      tokenUse: 'id',
    })
    const ours = await sign(rsa, { sub: 's1', token_use: 'id' }, { issuer, audience: 'app-1' })
    const theirs = await sign(rsa, { sub: 's1', token_use: 'id' }, { issuer, audience: 'app-2' })

    expect((await local(preset).verify(ours)).id).toBe('s1')
    expect(await reasonOf(local(preset).verify(theirs))).toBe('wrong_audience')
  })
})
