/** Why a sign-in was refused. */
export type AccessRefusal = 'not_allowed' | 'email_not_verified'

/**
 * Thrown from `onSignIn` when the account may not enter. `defineAuth` lets it propagate, so no
 * session is created; `signInCallback` turns it into `?error=<provider>_<code>`.
 */
export class AccessRefusedError extends Error {
  readonly code: AccessRefusal
  readonly provider: string
  constructor(code: AccessRefusal, provider: string) {
    super(`Sign-in through ${provider} refused: ${code}`)
    this.name = 'AccessRefusedError'
    this.code = code
    this.provider = provider
  }
}

/** Codes of {@link AccessConfigError}, one per configuration mistake `defineAccess` refuses. */
export type AccessConfigErrorCode =
  | 'no_owners'
  | 'invalid_owner_id'
  | 'invalid_owner_email'
  | 'invalid_roles'
  | 'unknown_role'
  | 'no_member_directory'
  | 'invalid_service_name'
  | 'invalid_service_token_hash'
  | 'invalid_service_scopes'
  | 'too_many_service_tokens'
  | 'service_scopes_differ'
  | 'duplicate_service_token'
  | 'invalid_error_path'

/**
 * Thrown while the app is being wired, never while serving a request: a configuration that could
 * let the wrong person in is refused at startup instead of being interpreted.
 */
export class AccessConfigError extends Error {
  readonly code: AccessConfigErrorCode
  constructor(code: AccessConfigErrorCode, message: string) {
    super(message)
    this.name = 'AccessConfigError'
    this.code = code
  }
}
