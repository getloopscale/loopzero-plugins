import type { JWTPayload } from 'jose'
import { defaultClaimsMapping, type JwtAuthOptions, type JwtClaimsMapping } from './verifier.js'

/**
 * Options for `defineJwtAuth` filled in from each provider's documentation (read 2026-12-21).
 * Spread one and override what differs: `defineJwtAuth({ ...auth0({ ... }), clockToleranceSeconds: 30 })`.
 *
 * Better Auth and Supabase Auth are tested against tokens their own software issued. The other
 * presets are written from the provider's documentation and have not been run against a live
 * tenant.
 */

const stripSlash = (url: string): string => url.replace(/\/+$/, '')

const str = (value: unknown): string | undefined =>
  typeof value === 'string' && value !== '' ? value : undefined

const list = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []

function withTenant(
  claims: JWTPayload,
  tenant: unknown,
  roles?: readonly string[],
): JwtClaimsMapping {
  const base = defaultClaimsMapping(claims)
  const id = str(tenant)
  return {
    ...base,
    ...(roles === undefined ? {} : { roles }),
    ...(id === undefined ? {} : { tenant: id }),
  }
}

/** Auth0 access tokens for an API. Tenant from `org_id`; scopes from `scope` and `permissions`. */
export function auth0(opts: { domain: string; audience: string }): JwtAuthOptions {
  const host = stripSlash(opts.domain.replace(/^https?:\/\//, ''))
  return {
    issuer: `https://${host}/`,
    audience: opts.audience,
    jwksUrl: `https://${host}/.well-known/jwks.json`,
    algorithms: ['RS256', 'PS256'],
    mapClaims: (claims) => withTenant(claims, claims.org_id),
  }
}

/**
 * Clerk session tokens (version 2). They carry no `aud`: `azp` is checked against
 * `authorizedParties` when the token has one, as Clerk documents. Tenant from `o.id`, role from
 * `o.rol`, scopes from `o.per`.
 */
export function clerk(opts: {
  frontendApiUrl: string
  authorizedParties: readonly string[]
}): JwtAuthOptions {
  const issuer = stripSlash(opts.frontendApiUrl)
  const parties = new Set(opts.authorizedParties)
  return {
    issuer,
    audience: null,
    jwksUrl: `${issuer}/.well-known/jwks.json`,
    requireClaims: {
      azp: (azp) => azp === undefined || (typeof azp === 'string' && parties.has(azp)),
    },
    mapClaims: (claims) => {
      const org = (claims.o ?? {}) as Record<string, unknown>
      const role = str(org.rol)
      const tenant = str(org.id)
      return {
        roles: role === undefined ? [] : [role],
        scopes:
          typeof org.per === 'string' ? org.per.split(',').filter((p) => p !== '') : list(org.per),
        ...(tenant === undefined ? {} : { tenant }),
      }
    },
  }
}

/**
 * Supabase Auth access tokens signed with an asymmetric key. A project still on the legacy HS256
 * secret publishes no key, so it cannot be verified this way: move it to signing keys first.
 * `role` is the Postgres role (`authenticated`), not an application role, so no roles are mapped.
 */
export function supabase(opts: { url: string; audience?: string }): JwtAuthOptions {
  const issuer = `${stripSlash(opts.url)}/auth/v1`
  return {
    issuer,
    audience: opts.audience ?? 'authenticated',
    jwksUrl: `${issuer}/.well-known/jwks.json`,
    algorithms: ['ES256', 'RS256', 'EdDSA'],
    mapClaims: (claims) => ({ ...defaultClaimsMapping(claims), roles: [] }),
  }
}

/** Seconds of clock skew allowed on Firebase's `auth_time`. */
const FIREBASE_CLOCK_SKEW_SECONDS = 60

/** Firebase Authentication ID tokens. Tenant from `firebase.tenant` (Identity Platform). */
export function firebase(opts: { projectId: string }): JwtAuthOptions {
  return {
    issuer: `https://securetoken.google.com/${opts.projectId}`,
    audience: opts.projectId,
    jwksUrl:
      'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
    algorithms: ['RS256'],
    // Firebase documents that auth_time must be in the past.
    requireClaims: {
      auth_time: (t) =>
        typeof t === 'number' && t <= Date.now() / 1000 + FIREBASE_CLOCK_SKEW_SECONDS,
    },
    mapClaims: (claims) =>
      withTenant(claims, (claims.firebase as { tenant?: unknown } | undefined)?.tenant),
  }
}

/**
 * WorkOS AuthKit access tokens. They carry no `aud`: `client_id` must be this app's client id.
 * Tenant from `org_id`, roles from `roles` (or `role`), scopes from `permissions`.
 */
export function workos(opts: { clientId: string; issuer?: string }): JwtAuthOptions {
  return {
    issuer: opts.issuer ?? `https://api.workos.com/user_management/${opts.clientId}`,
    audience: null,
    jwksUrl: `https://api.workos.com/sso/jwks/${opts.clientId}`,
    requireClaims: { client_id: (id) => id === opts.clientId },
    mapClaims: (claims) => {
      const role = str(claims.role)
      const roles = list(claims.roles)
      return withTenant(
        claims,
        claims.org_id,
        roles.length > 0 ? roles : role === undefined ? [] : [role],
      )
    },
  }
}

/**
 * Okta access tokens from a custom authorization server (`https://<domain>/oauth2/<id>`, or
 * `/oauth2/default`). Tokens from the org authorization server are not meant for your API. Scopes
 * from `scp`, roles from a `groups` claim when the server adds one.
 */
export function okta(opts: { issuer: string; audience?: string }): JwtAuthOptions {
  const issuer = stripSlash(opts.issuer)
  return {
    issuer,
    audience: opts.audience ?? 'api://default',
    jwksUrl: `${issuer}/v1/keys`,
    algorithms: ['RS256'],
    mapClaims: (claims) => ({ ...defaultClaimsMapping(claims), roles: list(claims.groups) }),
  }
}

/**
 * Amazon Cognito user pool tokens. An access token carries `client_id` instead of `aud`; an ID
 * token carries `aud`. `token_use` must match, as AWS documents. Roles from `cognito:groups`.
 */
export function cognito(opts: {
  region: string
  userPoolId: string
  clientId: string
  tokenUse?: 'access' | 'id'
}): JwtAuthOptions {
  const issuer = `https://cognito-idp.${opts.region}.amazonaws.com/${opts.userPoolId}`
  const tokenUse = opts.tokenUse ?? 'access'
  return {
    issuer,
    audience: tokenUse === 'id' ? opts.clientId : null,
    jwksUrl: `${issuer}/.well-known/jwks.json`,
    algorithms: ['RS256'],
    requireClaims: {
      token_use: (use) => use === tokenUse,
      ...(tokenUse === 'access' ? { client_id: (id: unknown) => id === opts.clientId } : {}),
    },
    mapClaims: (claims) => ({
      ...defaultClaimsMapping(claims),
      roles: list(claims['cognito:groups']),
    }),
  }
}

/**
 * Better Auth's `jwt` plugin. Issuer and audience default to the app's base URL, the key set to
 * `<baseUrl>/api/auth/jwks`, and the key to Ed25519.
 */
export function betterAuth(opts: {
  baseUrl: string
  issuer?: string
  audience?: string
  jwksPath?: string
}): JwtAuthOptions {
  const base = stripSlash(opts.baseUrl)
  return {
    issuer: opts.issuer ?? base,
    audience: opts.audience ?? base,
    jwksUrl: `${base}${opts.jwksPath ?? '/api/auth/jwks'}`,
    algorithms: ['EdDSA', 'Ed25519', 'ES256', 'ES512', 'RS256', 'PS256'],
  }
}
