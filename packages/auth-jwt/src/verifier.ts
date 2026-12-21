import { createRemoteJWKSet, errors, jwtVerify, type JWTPayload } from 'jose'
import type { AccessDecision, RoutePolicyInput, RouteSubject } from 'loopzero/server'
import {
  JwksUnavailableError,
  JwtConfigError,
  JwtRejectedError,
  type JwtRejectReason,
} from './errors.js'

/** The asymmetric algorithms a verifier may accept. `none` and every HMAC algorithm are refused. */
export type JwtAlgorithm =
  | 'RS256'
  | 'RS384'
  | 'RS512'
  | 'PS256'
  | 'PS384'
  | 'PS512'
  | 'ES256'
  | 'ES384'
  | 'ES512'
  | 'EdDSA'
  | 'Ed25519'

const ASYMMETRIC: ReadonlySet<string> = new Set<JwtAlgorithm>([
  'RS256',
  'RS384',
  'RS512',
  'PS256',
  'PS384',
  'PS512',
  'ES256',
  'ES384',
  'ES512',
  'EdDSA',
  'Ed25519',
])

const DEFAULT_ALGORITHMS: readonly JwtAlgorithm[] = ['RS256', 'PS256', 'ES256', 'EdDSA', 'Ed25519']
const DEFAULT_CLOCK_TOLERANCE_SECONDS = 60
const LOOPBACK_HOSTS: ReadonlySet<string> = new Set(['localhost', '127.0.0.1', '[::1]'])

/** What the app reads off a verified token, besides its subject. */
export interface JwtClaimsMapping {
  tenant?: string
  roles?: readonly string[]
  scopes?: readonly string[]
}

/** The caller a verified token stands for, as `ctx.subject`. */
export interface JwtSubject extends RouteSubject {
  /** The `sub` claim. */
  id: string
  kind: 'jwt'
  /** The issuer the token was verified against. */
  issuer: string
  /** The organization or tenant the provider put on the token, when it has one. */
  tenant?: string
  roles: readonly string[]
  scopes: readonly string[]
  /** Every claim of the verified payload. */
  claims: Readonly<JWTPayload>
}

/** A token the verifier refused, as handed to {@link JwtAuthOptions.onReject}. */
export interface JwtRejection {
  reason: JwtRejectReason
  /** What failed and why, on one line, without the token. */
  message: string
  issuer: string
}

export interface JwtAuthOptions {
  /** The exact `iss` the provider writes, trailing slash included when it writes one. */
  issuer: string
  /**
   * The `aud` this app expects, or `null` for a provider whose tokens carry none. With `null`, put
   * the check the provider documents instead (`client_id`, `azp`) in {@link requireClaims}.
   */
  audience: string | readonly string[] | null
  /** Default: `<issuer>/.well-known/jwks.json`. Must be https, except on a loopback host. */
  jwksUrl?: string
  /** Default: RS256, PS256, ES256 and EdDSA. Only asymmetric algorithms are accepted. */
  algorithms?: readonly JwtAlgorithm[]
  /** Seconds of clock skew tolerated on `exp` and `nbf`. Default 60. */
  clockToleranceSeconds?: number
  /** Checks on other claims. A claim absent from the token is passed as `undefined`. */
  requireClaims?: Readonly<Record<string, (value: unknown) => boolean>>
  /** Reads tenant, roles and scopes off the claims. Default: {@link defaultClaimsMapping}. */
  mapClaims?: (claims: JWTPayload) => JwtClaimsMapping
  /** Called once per refused token. Default: one `console.warn` line. The token is never passed. */
  onReject?: (rejection: JwtRejection) => void
  /** Key set cache. Defaults follow `jose`: 30 s between refetches, 10 min max age, 5 s timeout. */
  jwks?: { cooldownMs?: number; cacheMaxAgeMs?: number; timeoutMs?: number }
}

/** A route policy that reads only the subject. Assignable wherever LoopZero takes a `RoutePolicy`. */
export type JwtRoutePolicy = (input: Pick<RoutePolicyInput, 'subject'>) => AccessDecision

export interface JwtAuth {
  /**
   * The subject of the bearer token on `input` (the request `createContext` receives, its headers,
   * or the value of the `Authorization` header). `null` when there is no bearer token. Throws {@link JwtRejectedError}
   * (a 401) for a token that does not verify, and {@link JwksUnavailableError} when the key set
   * cannot be read.
   */
  subjectOf(input: BearerSource): Promise<JwtSubject | null>
  /** Verify one compact JWT. Throws like {@link JwtAuth.subjectOf}. */
  verify(token: string): Promise<JwtSubject>
  /** Admits a subject from this verifier that holds every one of `scopes`. */
  requireScopes(...scopes: readonly string[]): JwtRoutePolicy
  /** Admits a subject from this verifier that holds at least one of `roles`. */
  requireAnyRole(...roles: readonly string[]): JwtRoutePolicy
}

function strings(value: unknown): string[] {
  if (typeof value === 'string') return value.split(' ').filter((s) => s !== '')
  if (Array.isArray(value)) return value.filter((s): s is string => typeof s === 'string')
  return []
}

/**
 * Scopes from `scope` (space separated), `scp` (string or array) and `permissions` (array), and
 * roles from `roles`. No tenant: which claim names it differs by provider, so presets map it.
 */
export function defaultClaimsMapping(claims: JWTPayload): JwtClaimsMapping {
  return {
    scopes: [
      ...new Set([
        ...strings(claims.scope),
        ...strings(claims.scp),
        ...strings(claims.permissions),
      ]),
    ],
    roles: strings(claims.roles),
  }
}

function checkedJwksUrl(url: string): URL {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw new JwtConfigError('invalid_url', `jwksUrl "${url}" is not a URL`)
  }
  if (
    parsed.protocol !== 'https:' &&
    !(parsed.protocol === 'http:' && LOOPBACK_HOSTS.has(parsed.hostname))
  ) {
    throw new JwtConfigError(
      'insecure_url',
      `jwksUrl "${url}" must be https: keys read over plain http can be swapped in transit`,
    )
  }
  return parsed
}

function checkedAlgorithms(algorithms: readonly string[]): string[] {
  if (algorithms.length === 0) throw new JwtConfigError('no_algorithms', 'algorithms is empty')
  for (const alg of algorithms) {
    if (!ASYMMETRIC.has(alg)) {
      throw new JwtConfigError(
        'algorithm_not_allowed',
        `algorithm "${alg}" is not allowed: only asymmetric algorithms are, so a key the provider ` +
          'publishes can never be used as a shared secret',
      )
    }
  }
  return [...algorithms]
}

const CLAIM_REASONS: Readonly<Record<string, JwtRejectReason>> = {
  iss: 'wrong_issuer',
  aud: 'wrong_audience',
  nbf: 'not_yet_valid',
}

/** The refusal for a `jose` error, or `null` when the error is not about the token. */
function rejectionOf(error: unknown): JwtRejectedError | null {
  if (error instanceof errors.JWTExpired) return new JwtRejectedError('expired', error.message)
  if (error instanceof errors.JWTClaimValidationFailed) {
    return new JwtRejectedError(CLAIM_REASONS[error.claim] ?? 'claim_invalid', error.message)
  }
  if (error instanceof errors.JOSEAlgNotAllowed) {
    return new JwtRejectedError('algorithm_not_allowed', error.message)
  }
  if (
    error instanceof errors.JWKSNoMatchingKey ||
    error instanceof errors.JWKSMultipleMatchingKeys
  ) {
    return new JwtRejectedError('unknown_key', error.message)
  }
  if (error instanceof errors.JWSSignatureVerificationFailed) {
    return new JwtRejectedError('bad_signature', error.message)
  }
  if (
    error instanceof errors.JWSInvalid ||
    error instanceof errors.JWTInvalid ||
    error instanceof errors.JOSENotSupported
  ) {
    return new JwtRejectedError('malformed', error.message)
  }
  return null
}

/**
 * A request as `createContext` receives it: a Web `Request` on edge targets, a Node
 * `IncomingMessage` (plain header object, lower-cased names) under `loopzero dev` and `start`.
 */
export type BearerSource =
  | Request
  | Headers
  | { headers: Headers | Readonly<Record<string, string | readonly string[] | undefined>> }
  | string
  | null
  | undefined

/** Two Authorization values: no single credential to verify. */
const AMBIGUOUS = Symbol('ambiguous authorization')

function authorizationOf(input: BearerSource): string | null | undefined | typeof AMBIGUOUS {
  if (typeof input === 'string' || input === null || input === undefined) return input
  const headers = input instanceof Headers ? input : input.headers
  if (headers instanceof Headers) return headers.get('authorization')
  const value = headers.authorization
  if (typeof value === 'string' || value === undefined) return value ?? null
  return value.length === 1 ? (value[0] ?? null) : AMBIGUOUS
}

/** The token, `null` for no bearer credential, or `undefined` for one that cannot be read. */
function bearerOf(input: BearerSource): string | null | undefined {
  const header = authorizationOf(input)
  if (header === null || header === undefined) return null
  if (header === AMBIGUOUS) return undefined
  const value = header.trim()
  // Another scheme (Basic, a service token scheme) is someone else's credential, not a bad one.
  if (!/^Bearer(?![A-Za-z0-9_-])/i.test(value)) return null
  const match = /^Bearer[ \t]+([^\s,]+)$/i.exec(value)
  return match?.[1] ?? undefined
}

/** A claim check that throws has failed: the token is refused, not the request. */
function passes(check: (value: unknown) => boolean, value: unknown): boolean {
  try {
    return check(value)
  } catch {
    return false
  }
}

function deny(reason: string): AccessDecision {
  return { allowed: false, reason }
}

/**
 * A bearer JWT verifier for `server/context.ts`, over a provider's published key set.
 *
 * Throws {@link JwtConfigError} at once for a configuration that could accept a forged or foreign
 * token: no issuer, no audience decision, a key set over plain http, or a symmetric algorithm.
 */
export function defineJwtAuth(options: JwtAuthOptions): JwtAuth {
  if (typeof options.issuer !== 'string' || options.issuer.trim() === '') {
    throw new JwtConfigError('missing_issuer', 'issuer is required')
  }
  if (
    options.audience === undefined ||
    options.audience === '' ||
    (Array.isArray(options.audience) &&
      (options.audience.length === 0 || options.audience.includes('')))
  ) {
    throw new JwtConfigError(
      'missing_audience',
      'audience is required: the audience your API expects, or null for a provider whose tokens ' +
        'carry none, with the check it documents in requireClaims',
    )
  }
  const issuer = options.issuer
  const jwksUrl = checkedJwksUrl(
    options.jwksUrl ?? `${issuer.replace(/\/+$/, '')}/.well-known/jwks.json`,
  )
  const algorithms = checkedAlgorithms(options.algorithms ?? DEFAULT_ALGORITHMS)
  const audience = options.audience === null ? undefined : (options.audience as string | string[])
  const clockTolerance = options.clockToleranceSeconds ?? DEFAULT_CLOCK_TOLERANCE_SECONDS
  const mapClaims = options.mapClaims ?? defaultClaimsMapping
  const requireClaims = Object.entries(options.requireClaims ?? {})
  const onReject =
    options.onReject ??
    ((r: JwtRejection) => {
      console.warn(
        `[loopzero-auth-jwt] Bearer token rejected (${r.reason}): ${r.message} (issuer ${r.issuer})`,
      )
    })
  const keys = createRemoteJWKSet(jwksUrl, {
    ...(options.jwks?.cooldownMs === undefined
      ? {}
      : { cooldownDuration: options.jwks.cooldownMs }),
    ...(options.jwks?.cacheMaxAgeMs === undefined
      ? {}
      : { cacheMaxAge: options.jwks.cacheMaxAgeMs }),
    ...(options.jwks?.timeoutMs === undefined ? {} : { timeoutDuration: options.jwks.timeoutMs }),
  })

  function refuse(rejection: JwtRejectedError): never {
    onReject({ reason: rejection.reason, message: rejection.detail, issuer })
    throw rejection
  }

  async function verify(token: string): Promise<JwtSubject> {
    let payload: JWTPayload
    try {
      ;({ payload } = await jwtVerify(token, keys, {
        issuer,
        algorithms,
        clockTolerance,
        // A token with no expiry would be valid forever.
        requiredClaims: ['exp'],
        ...(audience === undefined ? {} : { audience }),
      }))
    } catch (error) {
      const rejection = rejectionOf(error)
      if (rejection !== null) refuse(rejection)
      throw new JwksUnavailableError(jwksUrl.href, error)
    }
    if (typeof payload.sub !== 'string' || payload.sub === '') {
      refuse(new JwtRejectedError('missing_subject', 'the token has no "sub" claim'))
    }
    for (const [claim, check] of requireClaims) {
      if (!passes(check, payload[claim])) {
        refuse(new JwtRejectedError('claim_invalid', `the "${claim}" claim failed its check`))
      }
    }
    const mapped = mapClaims(payload)
    const subject: JwtSubject = Object.freeze({
      id: payload.sub,
      kind: 'jwt',
      issuer,
      ...(mapped.tenant === undefined ? {} : { tenant: mapped.tenant }),
      roles: Object.freeze([...(mapped.roles ?? [])]),
      scopes: Object.freeze([...(mapped.scopes ?? [])]),
      claims: Object.freeze(payload),
    })
    issued.add(subject)
    return subject
  }

  // The subjects this verifier made. A policy admits only those: a subject with the same issuer
  // that another verifier, a plugin or the app built is refused, whatever claims it carries.
  const issued = new WeakSet<object>()
  const ours = (subject: RouteSubject | null): JwtSubject | null =>
    subject !== null && issued.has(subject) ? (subject as JwtSubject) : null

  return {
    async subjectOf(input) {
      const token = bearerOf(input)
      if (token === null) return null
      if (token === undefined) {
        refuse(
          new JwtRejectedError(
            'malformed',
            'the Authorization header is not one Bearer credential followed by a token',
          ),
        )
      }
      return verify(token)
    },
    verify,
    requireScopes(...scopes) {
      return ({ subject }) => {
        const caller = ours(subject)
        if (caller === null) return deny('not_signed_in')
        const missing = scopes.find((s) => !caller.scopes.includes(s))
        return missing === undefined ? { allowed: true } : deny(`scope_missing:${missing}`)
      }
    },
    requireAnyRole(...roles) {
      return ({ subject }) => {
        const caller = ours(subject)
        if (caller === null) return deny('not_signed_in')
        return roles.some((r) => caller.roles.includes(r))
          ? { allowed: true }
          : deny('role_missing')
      }
    },
  }
}
