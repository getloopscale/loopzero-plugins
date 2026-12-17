// loopzero-auth-google: Google OAuth (OIDC) provider for defineAuth.
//
// Implements OIDC discovery + PKCE + authorization-code flow + ID token validation
// per RFC 6749 (OAuth 2.0), RFC 7636 (PKCE), and OpenID Connect Core 1.0.
//
// Composes loopzero/server/auth primitives — does NOT reinvent crypto.
//
// Per plan g11-auth-architecture-implementation T2.2 + ADR D9:
// - GoogleProfile.sub is OIDC subject — case-sensitive, never lowercased.
// - Per v1.1 EC-3: opts.oidcBaseUrl overrides default; in NODE_ENV=test
// MOCK_GOOGLE_OIDC_BASE_URL env var takes precedence over opts (sidecar
// OIDC mock unblock for Playwright tests). Production builds ignore env.

import type { IncomingMessage } from 'node:http'
import type { AuthProvider, AuthResult, OAuthTransaction } from 'loopzero-sdk/server/auth'
import {
  discoverOidcProvider,
  pkceChallengeFromVerifier,
  verifyOAuthState,
  type OidcMetadata,
} from 'loopzero/server/auth'
import { createLocalJWKSet, errors as joseErrors, jwtVerify, type JSONWebKeySet } from 'jose'
import type { GoogleProfile, GoogleProviderOptions } from './types.js'

export type { GoogleProfile, GoogleProviderOptions } from './types.js'

const DEFAULT_GOOGLE_OIDC_BASE = 'https://accounts.google.com'
const GOOGLE_SCOPES = 'openid profile email'
// Google signs ID tokens with RS256 only. Pinning it closes algorithm confusion (`none`, or an HMAC
// keyed with the public key) whatever the discovery document advertises.
const ID_TOKEN_ALGORITHMS = ['RS256']

/**
 * The transaction as this provider reads it. `nonce` is not in the `OAuthTransaction` published by
 * every supported `loopzero-sdk`, so it is optional here: present, it goes on the authorization URL
 * and the ID token must echo it; absent, the URL carries no nonce and every other check still runs.
 */
type TransactionWithNonce = OAuthTransaction & { nonce?: string }

/** Which ID token check failed, on `GoogleAuthError.reason` when `code` is `id_token_invalid`. */
export type IdTokenFailure = 'signature' | 'iss' | 'aud' | 'exp' | 'nonce' | 'malformed'

/**
 * Raised when the OIDC exchange completes but does not yield a usable identity.
 *
 * `code` names the failing step (`missing_pkce_verifier`, …) so callers branch on a value rather
 * than on message text.
 */
export class GoogleAuthError extends Error {
  readonly code: string
  /** Set when `code` is `id_token_invalid`: which check the ID token failed. */
  readonly reason?: IdTokenFailure
  constructor(code: string, message: string, reason?: IdTokenFailure) {
    super(message)
    this.name = 'GoogleAuthError'
    this.code = code
    if (reason !== undefined) this.reason = reason
  }
}

const DEFAULT_TIMEOUT_MS = 10_000

/** Turns an aborted-by-deadline fetch into `GoogleAuthError('upstream_timeout')`; other errors pass through. */
function asUpstreamError(err: unknown, endpoint: string, limitMs: number): unknown {
  const timedOut = err instanceof Error && err.name === 'TimeoutError'
  return timedOut
    ? new GoogleAuthError(
        'upstream_timeout',
        `Google ${endpoint} did not answer within ${limitMs} ms`,
      )
    : err
}

interface TokenResponse {
  access_token?: string
  id_token?: string
  refresh_token?: string
  expires_in?: number
  token_type?: string
  scope?: string
}

// #192: loopback hosts are exempt from the https requirement below. A loopback
// target can only reach the same machine, so it cannot exfiltrate credentials
// to an external attacker — which is what lets the test sidecar mock keep using
// http://localhost while every production OIDC URL stays https-only.
function isLoopbackHost(hostname: string): boolean {
  // `URL.hostname` KEEPS the brackets for IPv6 (`new URL("http://[::1]").hostname`
  // === "[::1]"), so match the bracketed form; the bare "::1" is accepted too for
  // defensiveness. URL parsing already lowercases the host and normalizes
  // decimal/octal/hex IPv4 (e.g. 2130706433, 0x7f.0.0.1) to dotted-quad, so the
  // 127.0.0.0/8 regex catches every loopback IPv4 spelling.
  // #F-sec-3: "0.0.0.0" (INADDR_ANY) is a wildcard BIND address, not a loopback
  // DESTINATION — a discovery doc pointing http://0.0.0.0:PORT is a plaintext
  // exfil vector, not a local mock. It is NOT exempt. (URL parsing normalizes
  // the short form http://0/ to hostname "0.0.0.0", so that spelling is rejected
  // by the same omission; IPv6 unspecified "[::]" was never in this set.)
  if (hostname === 'localhost' || hostname === '[::1]' || hostname === '::1') {
    return true
  }
  return /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname)
}

// #192 SSRF guard: any URL we will fetch (the discovery base OR a discovered
// authorization/token/userinfo endpoint) MUST be https — loopback exempt. The
// token endpoint receives client_secret + auth code, so an attacker-controlled
// http endpoint would leak them in plaintext. NOTE: the finding's prescribed
// "discovered endpoint host == base host" check is deliberately NOT used —
// real Google discovery spans accounts.google.com / oauth2.googleapis.com /
// openidconnect.googleapis.com, so strict host-equality would break production.
// The https-except-loopback rule closes the plaintext-exfil vector without that
// breakage (supersedes finding #192 sub-fix (c); see CHANGELOG / changeset).
function assertSafeOidcUrl(rawUrl: string, context: string): void {
  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    throw new GoogleAuthError(
      'insecure_oidc_url',
      `${context} "${rawUrl}" is not a valid absolute URL`,
    )
  }
  if (parsed.protocol === 'https:') return
  if (parsed.protocol === 'http:' && isLoopbackHost(parsed.hostname)) return
  throw new GoogleAuthError(
    'insecure_oidc_url',
    `${context} must use https (got "${parsed.protocol}//${parsed.hostname}"); ` +
      'only loopback hosts may use http.',
  )
}

function resolveOidcBaseUrl(opts: GoogleProviderOptions): string {
  // EC-3 + #192: the test-only env override is the SSRF entry point most at
  // risk — an attacker who flips NODE_ENV=test could otherwise redirect
  // discovery to their server. Honor it ONLY when it targets loopback: a
  // loopback override cannot exfiltrate to an external host even if NODE_ENV
  // leaks into prod. This replaces the impractical "build-time flag" (a
  // published JS lib has no portable build flag) with a restriction that
  // directly kills the vector (#192 sub-fix (a)).
  if (process.env.NODE_ENV === 'test' && process.env.MOCK_GOOGLE_OIDC_BASE_URL) {
    const envBase = process.env.MOCK_GOOGLE_OIDC_BASE_URL
    let parsed: URL
    try {
      parsed = new URL(envBase)
    } catch {
      throw new GoogleAuthError(
        'ssrf_env_override_non_loopback',
        `MOCK_GOOGLE_OIDC_BASE_URL "${envBase}" is not a valid URL`,
      )
    }
    if (!isLoopbackHost(parsed.hostname)) {
      throw new GoogleAuthError(
        'ssrf_env_override_non_loopback',
        `MOCK_GOOGLE_OIDC_BASE_URL must target a loopback host (got "${parsed.hostname}"); ` +
          'the test override cannot point at an external host (SSRF guard, #192).',
      )
    }
    return envBase
  }
  const base = opts.oidcBaseUrl ?? DEFAULT_GOOGLE_OIDC_BASE
  // #192 sub-fix (b): a consumer-supplied base must still be https (or loopback).
  assertSafeOidcUrl(base, 'oidcBaseUrl')
  return base
}

/**
 * Discovery for `baseUrl`, refused unless the document names that same issuer.
 *
 * OIDC Discovery 1.0 section 4.3: the `issuer` in the document must be identical to the issuer the
 * document was fetched for. A document naming another issuer means the base URL does not lead to
 * the provider it claims, so nothing it lists (endpoints, keys) can be trusted.
 */
async function discoverIssuer(baseUrl: string): Promise<OidcMetadata & { issuer: string }> {
  const metadata = await discoverOidcProvider(baseUrl)
  const expected = baseUrl.replace(/\/$/, '')
  if (metadata.issuer !== expected) {
    throw new GoogleAuthError(
      'issuer_mismatch',
      `OIDC discovery for "${expected}" names issuer "${String(metadata.issuer)}"`,
    )
  }
  return metadata
}

/** The `iss` values a token from `issuer` may carry. Google also signs with the bare host name. */
function acceptedIssuers(issuer: string): string[] {
  return issuer === DEFAULT_GOOGLE_OIDC_BASE ? [issuer, 'accounts.google.com'] : [issuer]
}

/** Maps a jose failure to the ID token check it represents. */
function idTokenFailure(err: unknown): IdTokenFailure {
  if (err instanceof joseErrors.JWTExpired) return 'exp'
  if (err instanceof joseErrors.JWTClaimValidationFailed) {
    if (err.claim === 'iss') return 'iss'
    if (err.claim === 'aud') return 'aud'
    if (err.claim === 'exp' || err.claim === 'nbf' || err.claim === 'iat') return 'exp'
    return 'malformed'
  }
  if (
    err instanceof joseErrors.JWSSignatureVerificationFailed ||
    err instanceof joseErrors.JWKSNoMatchingKey ||
    err instanceof joseErrors.JOSEAlgNotAllowed
  ) {
    return 'signature'
  }
  return 'malformed'
}

interface IdTokenClaims {
  sub?: unknown
  email?: unknown
  email_verified?: unknown
  name?: unknown
  picture?: unknown
  locale?: unknown
  nonce?: unknown
}

/**
 * Verifies the ID token and returns its claims.
 *
 * The signature is checked against the keys published at the discovery `jwks_uri`, then `iss`,
 * `aud` (must contain `clientId`) and `exp`, then `nonce` when the transaction carries one. OIDC
 * Core 3.1.3.7 (6) would allow skipping the signature for a token read straight from the token
 * endpoint over TLS; it is checked anyway, so a compromised or misdirected token endpoint cannot
 * mint an identity.
 */
async function verifyIdToken(
  idToken: string,
  metadata: OidcMetadata & { issuer: string },
  clientId: string,
  nonce: string | undefined,
  timeoutMs: number,
): Promise<IdTokenClaims> {
  if (!metadata.jwks_uri) {
    throw new GoogleAuthError(
      'missing_jwks_uri',
      'OIDC discovery metadata lacks jwks_uri, so the ID token signature cannot be checked',
    )
  }
  assertSafeOidcUrl(metadata.jwks_uri, 'discovered jwks_uri')
  const jwksRes = await fetch(metadata.jwks_uri, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
  }).catch((err: unknown) => {
    throw asUpstreamError(err, 'JWKS endpoint', timeoutMs)
  })
  if (!jwksRes.ok) {
    throw new GoogleAuthError(
      'jwks_fetch_failed',
      `Google JWKS fetch failed: HTTP ${jwksRes.status}`,
    )
  }
  const jwks = (await jwksRes.json()) as JSONWebKeySet

  let claims: IdTokenClaims
  try {
    const verified = await jwtVerify(idToken, createLocalJWKSet(jwks), {
      issuer: acceptedIssuers(metadata.issuer),
      audience: clientId,
      algorithms: ID_TOKEN_ALGORITHMS,
      requiredClaims: ['exp'],
    })
    claims = verified.payload
  } catch (err) {
    const reason = idTokenFailure(err)
    throw new GoogleAuthError(
      'id_token_invalid',
      `Google ID token failed the ${reason} check`,
      reason,
    )
  }

  if (nonce !== undefined) {
    const echoed = typeof claims.nonce === 'string' ? claims.nonce : ''
    // verifyOAuthState compares in constant time and refuses empty values on either side.
    if (!verifyOAuthState(echoed, nonce)) {
      throw new GoogleAuthError(
        'id_token_invalid',
        'Google ID token nonce does not match the transaction nonce',
        'nonce',
      )
    }
  }
  return claims
}

/**
 * True when the request is a Web `Request` rather than Node's `IncomingMessage`.
 *
 * Duck-typed on `headers.get` instead of `instanceof Request`: the global is absent on some
 * runtimes and `instanceof` fails across realms, both of which would silently send a Web request
 * down the Node path and produce a nonsense URL rather than an error.
 */
function isWebRequest(req: IncomingMessage | Request): req is Request {
  return typeof (req as Request).headers?.get === 'function'
}

/**
 * The callback URL, from either request shape.
 *
 * A Web `Request` already carries an absolute URL. `IncomingMessage` carries a path plus a `host`
 * header, so an origin is synthesised — only the query string is read from the result, and the
 * scheme is never used.
 */
function parseCallbackUrl(req: IncomingMessage | Request): URL {
  if (isWebRequest(req)) return new URL(req.url)
  const host = req.headers.host ?? 'localhost'
  return new URL(`http://${host}${req.url ?? '/'}`)
}

/**
 * Google OAuth 2.0 / OIDC provider for `defineAuth`.
 *
 * Endpoints are discovered rather than hardcoded, and PKCE is mandatory: a transaction without a
 * `pkceVerifier` is rejected instead of silently downgrading to the weaker `state`-only flow. The
 * crypto primitives come from `loopzero/server/auth`; nothing here reimplements them.
 *
 * `oidcBaseUrl` exists so a test can point discovery at a mock. The `MOCK_GOOGLE_OIDC_BASE_URL`
 * environment variable overrides it, but only when `NODE_ENV === 'test'` — a production build
 * ignores that variable entirely, so the escape hatch cannot be opened from the outside.
 */
export function google(opts: GoogleProviderOptions): Omit<
  AuthProvider<GoogleProfile, 'google'>,
  'handleCallback'
> & {
  /**
   * Exchange the callback for a profile.
   *
   * Accepts a Web `Request` as well as Node's `IncomingMessage`: the SDK's `AuthProvider` types this
   * parameter as the Node shape, and LoopZero's route handler hands the Web one (#68).
   */
  handleCallback(
    req: IncomingMessage | Request,
    tx: OAuthTransaction,
  ): Promise<AuthResult<GoogleProfile, 'google'>>
} {
  return {
    name: 'google',

    async createAuthorizationURL(tx: TransactionWithNonce): Promise<URL> {
      if (!tx.pkceVerifier) {
        throw new GoogleAuthError(
          'missing_pkce_verifier',
          'OAuthTransaction must include pkceVerifier for Google (PKCE is mandatory per RFC 7636).',
        )
      }
      const baseUrl = resolveOidcBaseUrl(opts)
      const metadata = await discoverIssuer(baseUrl)
      // #192: a poisoned discovery doc could point the redirect target at an
      // attacker (open-redirect / phishing of state + client_id). Reject a
      // non-https authorization_endpoint before building the redirect URL.
      assertSafeOidcUrl(metadata.authorization_endpoint, 'discovered authorization_endpoint')
      const codeChallenge = await pkceChallengeFromVerifier(tx.pkceVerifier)

      const url = new URL(metadata.authorization_endpoint)
      url.searchParams.set('response_type', 'code')
      url.searchParams.set('client_id', opts.clientId)
      url.searchParams.set('redirect_uri', opts.redirectUri)
      url.searchParams.set('scope', GOOGLE_SCOPES)
      url.searchParams.set('state', tx.state)
      url.searchParams.set('code_challenge', codeChallenge)
      url.searchParams.set('code_challenge_method', 'S256')
      url.searchParams.set('prompt', opts.prompt ?? 'select_account')
      if (tx.nonce) url.searchParams.set('nonce', tx.nonce)
      return url
    },

    async handleCallback(
      req: IncomingMessage | Request,
      tx: TransactionWithNonce,
    ): Promise<AuthResult<GoogleProfile, 'google'>> {
      const url = parseCallbackUrl(req)
      const code = url.searchParams.get('code')
      const state = url.searchParams.get('state')

      if (!code) {
        throw new GoogleAuthError('missing_code', 'OAuth callback URL missing code query param')
      }
      if (!state || !verifyOAuthState(state, tx.state)) {
        throw new GoogleAuthError(
          'state_mismatch',
          'OAuth state query param does not match transaction state (CSRF guard)',
        )
      }
      if (!tx.pkceVerifier) {
        throw new GoogleAuthError(
          'missing_pkce_verifier',
          'Transaction missing pkceVerifier — Google requires PKCE',
        )
      }

      const baseUrl = resolveOidcBaseUrl(opts)
      const metadata = await discoverIssuer(baseUrl)
      // #192: validate the token endpoint BEFORE the client_secret-bearing POST
      // fires — a poisoned http token_endpoint would exfiltrate the secret +
      // auth code in plaintext.
      assertSafeOidcUrl(metadata.token_endpoint, 'discovered token_endpoint')

      // Token exchange
      const tokenBody = new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: opts.redirectUri,
        client_id: opts.clientId,
        client_secret: opts.clientSecret,
        code_verifier: tx.pkceVerifier,
      })
      const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS
      const tokenRes = await fetch(metadata.token_endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: tokenBody.toString(),
        signal: AbortSignal.timeout(timeoutMs),
      }).catch((err: unknown) => {
        throw asUpstreamError(err, 'token endpoint', timeoutMs)
      })
      if (!tokenRes.ok) {
        throw new GoogleAuthError(
          'token_exchange_failed',
          `Google token exchange failed: HTTP ${tokenRes.status}`,
        )
      }
      const tokens = (await tokenRes.json()) as TokenResponse
      if (!tokens.access_token) {
        throw new GoogleAuthError(
          'missing_access_token',
          'Google token response did not include access_token',
        )
      }

      if (!tokens.id_token) {
        throw new GoogleAuthError(
          'missing_id_token',
          'Google token response did not include id_token, so the identity cannot be verified',
        )
      }
      const claims = await verifyIdToken(
        tokens.id_token,
        metadata,
        opts.clientId,
        tx.nonce,
        timeoutMs,
      )
      // The profile comes from the verified claims; userinfo is not called. Its answer is not
      // signed, and every field read here is in the ID token for the `openid profile email` scope.
      if (typeof claims.sub !== 'string' || claims.sub === '') {
        throw new GoogleAuthError('missing_sub', 'Google ID token missing required sub claim')
      }
      if (typeof claims.email !== 'string' || claims.email === '') {
        throw new GoogleAuthError('missing_email', 'Google ID token missing required email claim')
      }
      const emailVerified = claims.email_verified === true
      if (!emailVerified && opts.requireVerifiedEmail !== false) {
        throw new GoogleAuthError(
          'email_not_verified',
          'Google reports the account email as not verified',
        )
      }

      // Wasp incident lesson (ADR D9): preserve sub verbatim, no normalization
      const profile: GoogleProfile = {
        sub: claims.sub,
        email: claims.email,
        email_verified: emailVerified,
        name: typeof claims.name === 'string' ? claims.name : undefined,
        picture: typeof claims.picture === 'string' ? claims.picture : undefined,
        locale: typeof claims.locale === 'string' ? claims.locale : undefined,
      }

      return {
        profile,
        providerName: 'google',
        rawTokens: {
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token,
          idToken: tokens.id_token,
          expiresAt: tokens.expires_in ? Date.now() + tokens.expires_in * 1000 : undefined,
        },
      }
    },
  }
}
