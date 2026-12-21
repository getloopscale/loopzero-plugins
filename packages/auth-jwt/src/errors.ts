/** Why a bearer token was refused. Logged on the server; the caller only sees `AUTH_REQUIRED`. */
export type JwtRejectReason =
  | 'malformed'
  | 'algorithm_not_allowed'
  | 'unknown_key'
  | 'bad_signature'
  | 'expired'
  | 'not_yet_valid'
  | 'wrong_issuer'
  | 'wrong_audience'
  | 'missing_subject'
  | 'claim_invalid'

/** Text from a token header or payload, made safe for one log line. */
function oneLine(text: string): string {
  let line = ''
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0
    const breaks =
      code < 0x20 || (code >= 0x7f && code <= 0x9f) || code === 0x2028 || code === 0x2029
    line += breaks ? ' ' : char
  }
  return line
}

/**
 * Thrown for a token the caller sent that does not verify.
 *
 * It carries `code: 'AUTH_REQUIRED'` and `status: 401`, the shape LoopZero answers with a 401 on
 * routes, actions and agent endpoints, so throwing it from `server/context.ts` is all an app does.
 * The message is the same for every reason, because LoopZero hands it to the caller, and telling a
 * caller which check failed helps whoever forges tokens. `reason` and `detail` are for the server
 * log, and never hold the token.
 */
export class JwtRejectedError extends Error {
  readonly code = 'AUTH_REQUIRED' as const
  readonly status = 401
  readonly reason: JwtRejectReason
  /** What failed, on one line. */
  readonly detail: string

  constructor(reason: JwtRejectReason, detail: string) {
    super('Bearer token rejected')
    this.name = 'JwtRejectedError'
    this.reason = reason
    this.detail = oneLine(detail)
  }
}

/**
 * The key set could not be read: the identity provider is down, slow or answered garbage.
 *
 * That is an outage on this side, not a bad credential, so it is NOT a 401. A 401 would make every
 * client throw its token away and sign in again while the provider is down.
 */
export class JwksUnavailableError extends Error {
  readonly code = 'JWKS_UNAVAILABLE' as const
  readonly jwksUrl: string

  constructor(jwksUrl: string, cause: unknown) {
    const why = cause instanceof Error ? cause.message : String(cause)
    super(`Could not read the JWKS at ${jwksUrl}: ${why}`, { cause })
    this.name = 'JwksUnavailableError'
    this.jwksUrl = jwksUrl
  }
}

/** Codes of {@link JwtConfigError}, one per configuration mistake `defineJwtAuth` refuses. */
export type JwtConfigErrorCode =
  | 'missing_issuer'
  | 'insecure_url'
  | 'invalid_url'
  | 'algorithm_not_allowed'
  | 'no_algorithms'
  | 'missing_audience'

/**
 * Thrown while the app is wired, never while serving: a verifier that would accept forged or
 * foreign tokens is refused at startup instead of being interpreted.
 */
export class JwtConfigError extends Error {
  readonly code: JwtConfigErrorCode

  constructor(code: JwtConfigErrorCode, message: string) {
    super(message)
    this.name = 'JwtConfigError'
    this.code = code
  }
}
