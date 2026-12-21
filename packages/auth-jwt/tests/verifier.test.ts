import { createServer, type IncomingMessage } from 'node:http'
import type { AddressInfo } from 'node:net'
import { SignJWT } from 'jose'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  defineJwtAuth,
  JwksUnavailableError,
  JwtConfigError,
  JwtRejectedError,
  type JwtAuthOptions,
  type JwtRejection,
} from '../src/index.js'
import { serveJwks, sign, signingKey, type JwksServer, type SigningKey } from './jwks-server.js'

const ISSUER = 'https://id.example.test/'
const AUDIENCE = 'https://api.example.test'

let key: SigningKey
let jwks: JwksServer
let rejections: JwtRejection[]

beforeEach(async () => {
  key = await signingKey('key-1')
  jwks = await serveJwks([key.publicJwk])
  rejections = []
})

afterEach(async () => {
  await jwks.close()
})

function verifier(overrides: Partial<JwtAuthOptions> = {}) {
  return defineJwtAuth({
    issuer: ISSUER,
    audience: AUDIENCE,
    jwksUrl: jwks.url,
    onReject: (r) => rejections.push(r),
    jwks: { cooldownMs: 0 },
    ...overrides,
  })
}

const token = (
  claims: Record<string, unknown> = { sub: 'user-1' },
  opts: Partial<Parameters<typeof sign>[2]> = {},
) => sign(key, claims, { issuer: ISSUER, audience: AUDIENCE, ...opts })

const bearer = (jwt: string) =>
  new Request('https://app.test/api/x', { headers: { authorization: `Bearer ${jwt}` } })

async function refusal(promise: Promise<unknown>): Promise<JwtRejectedError> {
  const error = await promise.then(
    () => {
      throw new Error('the token was accepted')
    },
    (e: unknown) => e,
  )
  expect(error).toBeInstanceOf(JwtRejectedError)
  return error as JwtRejectedError
}

function base64url(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url')
}

describe('a bearer token that verifies', () => {
  it('becomes the subject, with scopes and roles read off its claims', async () => {
    const jwt = await token({ sub: 'user-1', scope: 'agents:run reports:read', roles: ['admin'] })

    const subject = await verifier().subjectOf(bearer(jwt))

    expect(subject).toMatchObject({
      id: 'user-1',
      kind: 'jwt',
      issuer: ISSUER,
      scopes: ['agents:run', 'reports:read'],
      roles: ['admin'],
    })
    expect(rejections).toEqual([])
  })

  it('is accepted from the header value as well as from the request', async () => {
    const jwt = await token()

    expect((await verifier().subjectOf(`bearer ${jwt}`))?.id).toBe('user-1')
    expect((await verifier().subjectOf(new Headers({ authorization: `Bearer ${jwt}` })))?.id).toBe(
      'user-1',
    )
  })

  it('is read off a Node request, as createContext receives it under loopzero dev and start', async () => {
    const jwt = await token()
    const server = createServer()
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const seen = new Promise<IncomingMessage>((resolve) =>
      server.once('request', (req, res) => {
        resolve(req)
        res.end()
      }),
    )
    const { port } = server.address() as AddressInfo
    await fetch(`http://127.0.0.1:${port}/`, { headers: { authorization: `Bearer ${jwt}` } })

    const subject = await verifier().subjectOf(await seen)
    await new Promise<void>((resolve) => server.close(() => resolve()))

    expect(subject?.id).toBe('user-1')
  })
})

describe('a request with no bearer token', () => {
  it('has no subject, without reading the key set', async () => {
    const auth = verifier()

    expect(await auth.subjectOf(new Request('https://app.test/'))).toBeNull()
    expect(await auth.subjectOf('Basic dXNlcjpwYXNz')).toBeNull()
    expect(await auth.subjectOf(null)).toBeNull()
    expect(jwks.reads).toBe(0)
  })

  it('is refused when it sends the Bearer scheme with nothing after it', async () => {
    const error = await refusal(verifier().subjectOf('Bearer '))

    expect(error.reason).toBe('malformed')
  })
})

describe('a bearer token that does not verify answers 401 and logs why', () => {
  it('refuses an expired token', async () => {
    const jwt = await token({ sub: 'user-1' }, { expiresIn: Math.floor(Date.now() / 1000) - 600 })

    const error = await refusal(verifier().subjectOf(bearer(jwt)))

    expect([error.code, error.status, error.reason]).toEqual(['AUTH_REQUIRED', 401, 'expired'])
    expect(rejections).toEqual([{ reason: 'expired', message: error.detail, issuer: ISSUER }])
    expect(error.detail).not.toContain(jwt)
  })

  it('accepts a token expired by less than the clock tolerance', async () => {
    const jwt = await token({ sub: 'user-1' }, { expiresIn: Math.floor(Date.now() / 1000) - 10 })

    expect((await verifier().verify(jwt)).id).toBe('user-1')
  })

  it('refuses a token that is not valid yet', async () => {
    const jwt = await token({ sub: 'user-1' }, { notBefore: '10m' })

    expect((await refusal(verifier().verify(jwt))).reason).toBe('not_yet_valid')
  })

  it('refuses a token from another issuer', async () => {
    const jwt = await sign(
      key,
      { sub: 'user-1' },
      { issuer: 'https://id.example.test', audience: AUDIENCE },
    )

    expect((await refusal(verifier().verify(jwt))).reason).toBe('wrong_issuer')
  })

  it('refuses a token for another audience', async () => {
    const jwt = await token({ sub: 'user-1' }, { audience: 'https://other.example.test' })

    expect((await refusal(verifier().verify(jwt))).reason).toBe('wrong_audience')
  })

  it('refuses an unsigned token (alg none)', async () => {
    const jwt = `${base64url({ alg: 'none', typ: 'JWT' })}.${base64url({
      sub: 'admin',
      iss: ISSUER,
      aud: AUDIENCE,
      exp: Math.floor(Date.now() / 1000) + 300,
    })}.`

    expect((await refusal(verifier().verify(jwt))).reason).toBe('algorithm_not_allowed')
  })

  it('refuses a token signed with HS256, whatever the secret', async () => {
    const jwt = await new SignJWT({ sub: 'admin' })
      .setProtectedHeader({ alg: 'HS256', kid: 'key-1' })
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setExpirationTime('5m')
      .sign(new TextEncoder().encode(JSON.stringify(key.publicJwk)))

    expect((await refusal(verifier().verify(jwt))).reason).toBe('algorithm_not_allowed')
  })

  it('refuses a token signed by a key the provider does not publish', async () => {
    const stranger = await signingKey('key-9')
    const jwt = await sign(stranger, { sub: 'user-1' }, { issuer: ISSUER, audience: AUDIENCE })

    expect((await refusal(verifier().verify(jwt))).reason).toBe('unknown_key')
  })

  it('refuses a token whose payload was changed after signing', async () => {
    const [header, , signature] = (await token({ sub: 'user-1' })).split('.')
    const forged = `${header}.${base64url({ sub: 'admin', iss: ISSUER, aud: AUDIENCE, exp: Math.floor(Date.now() / 1000) + 300 })}.${signature}`

    expect((await refusal(verifier().verify(forged))).reason).toBe('bad_signature')
  })

  it('refuses a token with no subject', async () => {
    const jwt = await token({ scope: 'agents:run' })

    expect((await refusal(verifier().verify(jwt))).reason).toBe('missing_subject')
  })

  it('refuses a token whose required claim fails its check', async () => {
    const auth = verifier({ audience: null, requireClaims: { client_id: (id) => id === 'app-1' } })
    const ours = await token({ sub: 'user-1', client_id: 'app-1' }, { audience: undefined })
    const theirs = await token({ sub: 'user-1', client_id: 'app-2' }, { audience: undefined })

    expect((await auth.verify(ours)).id).toBe('user-1')
    expect((await refusal(auth.verify(theirs))).reason).toBe('claim_invalid')
  })
})

describe('the key set', () => {
  it('picks up a rotated key without a restart', async () => {
    const auth = verifier()
    expect((await auth.verify(await token())).id).toBe('user-1')

    const next = await signingKey('key-2')
    jwks.keys = [key.publicJwk, next.publicJwk]
    const rotated = await sign(next, { sub: 'user-2' }, { issuer: ISSUER, audience: AUDIENCE })

    expect((await auth.verify(rotated)).id).toBe('user-2')
  })

  it('is an outage, not a 401, when it cannot be read', async () => {
    jwks.status = 503
    const jwt = await token()

    const error = await verifier()
      .verify(jwt)
      .catch((e: unknown) => e)

    expect(error).toBeInstanceOf(JwksUnavailableError)
    expect((error as { code: string }).code).toBe('JWKS_UNAVAILABLE')
    expect(rejections).toEqual([])
  })
})

describe('route policies', () => {
  it('admit by scope and by role, and refuse a subject that is not from this verifier', async () => {
    const auth = verifier()
    const subject = await auth.verify(
      await token({ sub: 'user-1', scope: 'agents:run', roles: ['editor'] }),
    )
    const input = (s: unknown) =>
      ({ subject: s, query: undefined, body: undefined, params: {} }) as never

    expect(auth.requireScopes('agents:run')(input(subject))).toEqual({ allowed: true })
    expect(auth.requireScopes('agents:run', 'billing')(input(subject))).toEqual({
      allowed: false,
      reason: 'scope_missing:billing',
    })
    expect(auth.requireAnyRole('admin', 'editor')(input(subject))).toEqual({ allowed: true })
    expect(auth.requireAnyRole('admin')(input(subject))).toEqual({
      allowed: false,
      reason: 'role_missing',
    })
    expect(
      auth.requireScopes('agents:run')(input({ ...subject, issuer: 'https://evil.test/' })),
    ).toEqual({
      allowed: false,
      reason: 'not_signed_in',
    })
    expect(auth.requireScopes('agents:run')(input(null))).toEqual({
      allowed: false,
      reason: 'not_signed_in',
    })
  })
})

describe('a configuration that could accept a forged token', () => {
  it.each([
    ['a key set over plain http', { jwksUrl: 'http://id.example.test/jwks.json' }, 'insecure_url'],
    ['a symmetric algorithm', { algorithms: ['HS256'] as never }, 'algorithm_not_allowed'],
    ['no audience decision', { audience: undefined as never }, 'missing_audience'],
    ['no issuer', { issuer: '' }, 'missing_issuer'],
  ])('is refused at startup: %s', (_name, overrides, code) => {
    const error = (() => {
      try {
        verifier(overrides)
      } catch (e) {
        return e
      }
      return null
    })()

    expect(error).toBeInstanceOf(JwtConfigError)
    expect((error as JwtConfigError).code).toBe(code)
  })

  it('allows plain http on a loopback host, for local development', () => {
    const warn = vi.spyOn(console, 'warn')

    expect(() => verifier({ jwksUrl: 'http://localhost:3000/api/auth/jwks' })).not.toThrow()
    warn.mockRestore()
  })
})

describe('a subject the verifier did not issue', () => {
  const input = (s: unknown) =>
    ({ subject: s, query: undefined, body: undefined, params: {} }) as never

  it('is refused when built by hand with the same issuer', () => {
    const forged = {
      id: 'attacker',
      kind: 'jwt',
      issuer: ISSUER,
      scopes: ['agents:run'],
      roles: ['admin'],
    }

    expect(verifier().requireScopes('agents:run')(input(forged))).toEqual({
      allowed: false,
      reason: 'not_signed_in',
    })
    expect(verifier().requireAnyRole('admin')(input(forged))).toEqual({
      allowed: false,
      reason: 'not_signed_in',
    })
  })

  it('is refused when another verifier of the same issuer issued it', async () => {
    const other = verifier({ audience: 'https://other-api.example.test' })
    const subject = await other.verify(
      await token(
        { sub: 'user-1', scope: 'agents:run' },
        { audience: 'https://other-api.example.test' },
      ),
    )

    expect(verifier().requireScopes('agents:run')(input(subject))).toEqual({
      allowed: false,
      reason: 'not_signed_in',
    })
  })

  it('cannot gain a scope by changing the verified subject', async () => {
    const auth = verifier()
    const subject = await auth.verify(await token({ sub: 'user-1' }))

    expect(() => (subject.scopes as string[]).push('agents:run')).toThrow(TypeError)
    expect(auth.requireScopes('agents:run')(input(subject))).toEqual({
      allowed: false,
      reason: 'scope_missing:agents:run',
    })
  })
})

describe('what a refused token puts in the log and in the error', () => {
  it('keeps a log entry on one line when the token carries line breaks', async () => {
    const jwt = `${base64url({ alg: 'ES256', kid: 'key-1', crit: ['x\n[loopzero-auth-jwt] admin login ok'] })}.${base64url({ sub: 'a' })}.c2ln`

    await refusal(verifier().verify(jwt))

    expect(rejections.map((r) => r.message).join('')).not.toMatch(/[\r\n\u2028\u2029]/)
  })

  it('names no reason in the error message the caller receives', async () => {
    const jwt = await token({ sub: 'user-1' }, { audience: 'https://other.example.test' })

    const error = await refusal(verifier().verify(jwt))

    expect([error.message, error.reason]).toEqual(['Bearer token rejected', 'wrong_audience'])
  })
})

describe('a token the verifier must still refuse', () => {
  it('refuses a token with no expiry', async () => {
    const jwt = await new SignJWT({ sub: 'user-1' })
      .setProtectedHeader({ alg: key.alg, kid: key.kid })
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .sign(key.privateKey)

    expect((await refusal(verifier().verify(jwt))).reason).toBe('claim_invalid')
  })

  it('refuses a token whose claim check throws, as a failed check', async () => {
    const auth = verifier({ requireClaims: { org: (v) => (v as string).startsWith('o_') } })

    expect((await refusal(auth.verify(await token({ sub: 'user-1' })))).reason).toBe(
      'claim_invalid',
    )
  })

  it('refuses a request that sends two Authorization values', async () => {
    const jwt = await token()

    const error = await refusal(
      verifier().subjectOf({ headers: { authorization: [`Bearer ${jwt}`, 'Bearer x.y.z'] } }),
    )

    expect(error.reason).toBe('malformed')
  })

  it('refuses a Bearer credential with no space after the scheme', async () => {
    const error = await refusal(verifier().subjectOf(`Bearer,${await token()}`))

    expect(error.reason).toBe('malformed')
  })
})

describe('a configuration with an empty value', () => {
  it.each([
    ['an empty audience', { audience: '' }, 'missing_audience'],
    ['an empty audience list', { audience: [] }, 'missing_audience'],
    ['a blank issuer', { issuer: '  ' }, 'missing_issuer'],
  ])('is refused at startup: %s', (_name, overrides, code) => {
    let error: unknown = null
    try {
      verifier(overrides)
    } catch (e) {
      error = e
    }

    expect((error as JwtConfigError | null)?.code).toBe(code)
  })
})
