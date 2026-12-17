import { clearTransactionCookie, type AuthOrchestrator } from 'loopzero-sdk/server/auth'
import { AccessConfigError } from './errors.js'

export interface SignInCallbackOptions<TSession> {
  auth: AuthOrchestrator<TSession>
  /** The provider name registered with `defineAuth`, also the prefix of the error code. */
  provider: string
  /** Page that receives `?error=<provider>_<code>`. Default `/login`. Must be a same-site path. */
  errorPath?: string
  /**
   * Called with every error before the redirect. Errors without a `code` (a bug, an outage) are
   * also written to `console.error` when this is not given, so they are never silent.
   */
  onError?: (error: unknown) => void
}

const CODE = /^[a-z0-9_]{1,64}$/

/** A same-site path: starts with one `/`, never `//` or `/\`, which browsers read as another host. */
function isSitePath(path: string): boolean {
  return path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/\\')
}

/** The error's `code` without the SDK's `oauth_` prefix, or `internal_error` for an untyped error. */
function errorCode(error: unknown): string | null {
  const code = (error as { code?: unknown } | null)?.code
  if (typeof code !== 'string' || !CODE.test(code)) return null
  return code.replace(/^oauth_/, '')
}

function redirect(location: string, headers = new Headers()): Response {
  headers.set('location', location)
  return new Response(null, { status: 302, headers })
}

/**
 * A route handler that ends every OAuth callback on a page.
 *
 * Success redirects to the transaction's `returnTo` (or `/`) with the session cookie set. Any
 * failure redirects to `${errorPath}?error=<provider>_<code>` and clears the transaction cookie,
 * which `finishSignInWeb` does not do when it throws. The browser never receives a JSON error.
 */
export function signInCallback<TSession>(
  opts: SignInCallbackOptions<TSession>,
): (request: Request) => Promise<Response> {
  const errorPath = opts.errorPath ?? '/login'
  if (!isSitePath(errorPath)) {
    throw new AccessConfigError(
      'invalid_error_path',
      `errorPath "${errorPath}" must be a path on this site, starting with a single /`,
    )
  }

  return async (request) => {
    const headers = new Headers()
    try {
      const { returnTo } = await opts.auth.finishSignInWeb(opts.provider, request, headers)
      return redirect(returnTo && isSitePath(returnTo) ? returnTo : '/', headers)
    } catch (error) {
      const code = errorCode(error)
      if (opts.onError) opts.onError(error)
      else if (code === null) console.error('[loopzero-auth-access] sign-in callback failed', error)
      // Fresh headers: nothing written before the failure (a session cookie) may reach the browser.
      const failed = new Headers()
      clearTransactionCookie(failed)
      const query = new URLSearchParams({ error: `${opts.provider}_${code ?? 'internal_error'}` })
      return redirect(`${errorPath}?${query.toString()}`, failed)
    }
  }
}
