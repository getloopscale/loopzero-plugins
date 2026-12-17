# loopzero-auth-google

Google OAuth (OIDC) provider for [`loopzero-sdk`](https://www.npmjs.com/package/loopzero-sdk) auth orchestrator (`Auth.create`).

Composes OIDC discovery + PKCE (S256) + authorization-code flow + ID token validation using `loopzero/server/auth` primitives. One runtime dependency, [`jose`](https://www.npmjs.com/package/jose), which checks the ID token signature.

## Install

```bash
pnpm add loopzero-auth-google loopzero-sdk loopzero
```

Peer dependencies: `loopzero-sdk` and `loopzero`, both `>=0.1.0 <1.0.0`.

## Usage

<!-- doc-example: needs="./session.js" -->

```ts
// server/auth/index.ts
import { Auth } from 'loopzero-sdk/server/auth'
import { google, type GoogleProfile } from 'loopzero-auth-google'
import { sessionManager } from './session.js'

// `Auth.create`, not `Auth.create`. The function existed in `loopzero-sdk` 2.x and is gone
// from 4.x, which is what npm serves; the options are unchanged, only the entry point moved.
export const auth = Auth.create({
  session: sessionManager,
  providers: [
    google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      redirectUri: 'https://myapp.com/api/auth/google/callback',
    }),
  ],
  onSignIn: async ({ profile }) => {
    // `onSignIn` is typed `<TProfile>(args: { profile: TProfile; … })`. TProfile is unbound, so
    // the callback cannot annotate it and the cast is what a consumer actually writes.
    const p = profile as GoogleProfile // { sub, email, email_verified, name?, picture?, locale? }
    return { userId: p.sub, email: p.email }
  },
})
```

Wire into your routes:

> **Two ways in, and they differ by request shape.** `Auth.create`'s orchestrator
> (`startSignIn` / `finishSignIn`) takes Node's `IncomingMessage` / `ServerResponse`, so it
> needs a Node server. The provider itself also accepts a Web `Request`, which is what
> LoopZero's `route()` handler hands you, so inside LoopZero you drive the provider directly
> and own the session, as below.

<!-- doc-example: needs="../../../auth/index.js" -->

```ts
// server/routes/auth/google/start.ts
import { generateOAuthState, generatePkceChallenge } from 'loopzero/server/auth'
import { route } from 'loopzero/server'
import { provider, saveTransaction } from '../../../auth/index.js'

export const GET = route()
  // Public because the visitor arrives WITHOUT a session — starting or finishing a
  // sign-in is what gives them one. Writing it is a decision, not a formality: it is
  // what tells a reader this route is open on purpose rather than by omission.
  .policy('public')
  .handler(async () => {
    const pkce = await generatePkceChallenge()
    const tx = {
      state: generateOAuthState(),
      pkceVerifier: pkce.codeVerifier,
      createdAt: Date.now(),
      expiresAt: Date.now() + 600_000,
    }
    const headers = new Headers()
    saveTransaction(headers, tx) // your cookie; it must survive the round-trip
    headers.set('location', (await provider.createAuthorizationURL(tx)).href)
    return new Response(null, { status: 302, headers })
  })
  .build()
```

<!-- doc-example: needs="../../../auth/index.js" -->

```ts
// server/routes/auth/google/callback.ts
import { route } from 'loopzero/server'
import { provider, sessions, loadTransaction } from '../../../auth/index.js'

export const GET = route()
  // Public because the visitor arrives WITHOUT a session — starting or finishing a
  // sign-in is what gives them one. Writing it is a decision, not a formality: it is
  // what tells a reader this route is open on purpose rather than by omission.
  .policy('public')
  .handler(async ({ request }) => {
    const { profile } = await provider.handleCallback(request, loadTransaction(request))
    const headers = new Headers()
    await sessions.createSession(headers, { userId: profile.sub, email: profile.email })
    headers.set('location', '/')
    return new Response(null, { status: 302, headers })
  })
  .build()
```

`sessions` is a `createSessionManagerWeb(...)` from `loopzero/server/auth`, which writes the
session cookie into a `Headers` you own, which is what lets the whole flow stay on the Web
shapes LoopZero gives you. The transaction (state + PKCE verifier) is yours to carry across
the redirect; `handleCallback` rejects a callback whose `state` does not match it.

## Required in production: `LOOPZERO_OAUTH_TX_SECRET`

**Set this, or the OAuth transaction cookie is encrypted with a constant published inside
`loopzero-sdk`.**

That cookie carries `state` and `pkceVerifier`, the two values that make an authorization-code flow
safe against CSRF and against an intercepted code. Measured 2026-08-24 in `loopzero-sdk@2.18.0`, its
encryption key is resolved as:

1. `opts.session.secret`: **unreachable**: `DefineAuthOptions.session` is typed
   `SessionManager<TSession>`, which declares four methods and no `secret`.
2. `process.env.LOOPZERO_OAUTH_TX_SECRET`
3. a literal that ships in the package.

So without the environment variable, step 3 is what you get. The length guard does not help: the
constant is 48 characters, and the check is on length rather than provenance.

```bash
# 32 random bytes, base64url. Rotate it like any other signing key.
export LOOPZERO_OAUTH_TX_SECRET="$(node -e 'console.log(require("node:crypto").randomBytes(32).toString("base64url"))')"
```

This package cannot fix it: it implements a type contract and never constructs the orchestrator, so
there is no seam here to guard. The defect is tracked against `loopzero-sdk` and pinned by
`integration/tests/seam/sdk-tx-cookie-defects.offline.test.ts`, which goes red when it is fixed.

**Related, and worth knowing:** in that same version the transaction cookie is written as
`loopzero_oauth_tx` while its store reads `__Host-loopzero_oauth_tx`. The missing prefix drops the
`__Host-` guarantee (a sibling subdomain can set the cookie), and it is also why the callback
currently cannot complete. Fixing the name makes the secret defect reachable, so the two want fixing
in that order.

## Google Cloud Console setup

1. Open [Google Cloud Console → APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials).
2. Create OAuth 2.0 Client ID:
   - Application type: **Web application**
   - Authorized redirect URI: `https://<your-domain>/api/auth/google/callback` (and `http://localhost:3000/api/auth/google/callback` for local dev)
3. Copy the Client ID + Client Secret into `.env`:
   ```
   GOOGLE_CLIENT_ID=...apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=GOCSPX-...
   ```
4. Required scopes are added automatically: `openid`, `profile`, `email`.

## Profile shape

```ts
interface GoogleProfile {
  sub: string // OIDC subject — case-sensitive, never lowercased
  email: string
  email_verified: boolean
  name?: string
  picture?: string
  locale?: string
}
```

Per plan ADR D9 (Wasp incident lesson): `sub` is the canonical Google user identifier and is preserved verbatim. **Never lowercase, normalize, or trim it.** Different `sub` casings refer to different Google accounts.

The profile is read from the claims of the ID token, after it passes every check below. The userinfo endpoint is not called.

## What the provider checks

| Check                                                                   | When                                            | Error `code`                              |
| ----------------------------------------------------------------------- | ----------------------------------------------- | ----------------------------------------- |
| Discovery document names the issuer it was fetched for                  | Before redirecting and before the code exchange | `issuer_mismatch`                         |
| PKCE S256 challenge on the URL, verifier on the exchange                | Always                                          | `missing_pkce_verifier`                   |
| `state` from the callback equals the transaction state (constant time)  | Callback                                        | `state_mismatch`                          |
| Token response carries an `id_token`                                    | Callback                                        | `missing_id_token`                        |
| ID token signature, RS256, against the keys at the discovery `jwks_uri` | Callback                                        | `id_token_invalid`, `reason: 'signature'` |
| `iss` is the issuer (or `accounts.google.com` for Google itself)        | Callback                                        | `id_token_invalid`, `reason: 'iss'`       |
| `aud` contains `clientId`                                               | Callback                                        | `id_token_invalid`, `reason: 'aud'`       |
| `exp` is in the future                                                  | Callback                                        | `id_token_invalid`, `reason: 'exp'`       |
| `nonce` equals the transaction nonce (constant time)                    | Callback, when the transaction has a `nonce`    | `id_token_invalid`, `reason: 'nonce'`     |
| `email_verified` is `true`                                              | Callback, unless `requireVerifiedEmail: false`  | `email_not_verified`                      |

The nonce is sent on the authorization URL and required in the ID token when the `OAuthTransaction` carries one. A `loopzero-sdk` whose transactions have no `nonce` still gets every other check.

The authorization URL also carries `prompt=select_account`, so a browser signed in to several Google accounts asks which one to use. Pass `prompt: 'consent'` or `prompt: 'none'` to change it.

```ts
google({
  clientId: process.env.GOOGLE_CLIENT_ID!,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
  redirectUri: 'https://myapp.example/api/auth/google/callback',
  prompt: 'select_account', // the default
  requireVerifiedEmail: true, // the default
})
```

## Custom scopes (advanced)

The `google()` factory ships with `openid profile email`. If you need additional scopes (Drive, Gmail, Calendar, etc.), wrap the provider and post-process the URL:

```ts
import type { OAuthTransaction } from 'loopzero-sdk/server/auth'

import { google as baseGoogle, type GoogleProviderOptions } from 'loopzero-auth-google'

function googleWithDriveScope(opts: GoogleProviderOptions) {
  const base = baseGoogle(opts)
  return {
    ...base,
    async createAuthorizationURL(tx: OAuthTransaction) {
      const url = await base.createAuthorizationURL(tx)
      url.searchParams.set(
        'scope',
        'openid profile email https://www.googleapis.com/auth/drive.readonly',
      )
      return url
    },
  }
}
```

Custom scopes will land first-class via `opts.scopes` in a future minor release once demand is observed.

## Testing

For end-to-end tests that need to exercise the OIDC flow without hitting real Google, set:

```bash
NODE_ENV=test
MOCK_GOOGLE_OIDC_BASE_URL=http://localhost:9999
```

The provider will route OIDC discovery to the local sidecar instead of `accounts.google.com`. Production builds (`NODE_ENV !== 'test'`) **ignore** this env var: it is a test-only escape hatch (security pattern mirrors `LOOPZERO_TEST_RESPONSE_OVERRIDE`).

## Timeouts

Every call to Google's token and JWKS endpoints is bounded by `timeoutMs` (default `10000`). A call that does not answer in time rejects with a `GoogleAuthError` whose `code` is `upstream_timeout`. Other network errors propagate unchanged.

<!-- doc-example: partial -->

```ts
google({ /* ... */ timeoutMs: 5_000 })
```

## Troubleshooting

| Error code                      | Meaning                                          | Likely cause                                                                                   |
| ------------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `missing_pkce_verifier`         | `OAuthTransaction.pkceVerifier` missing          | The orchestrator should populate it; check `Auth.create` wiring                                |
| `state_mismatch`                | Callback `state` doesn't match transaction state | Either CSRF attempt OR user resubmitted a stale callback. Restart sign-in                      |
| `token_exchange_failed`         | Google rejected the code exchange                | Wrong `clientSecret`, expired code, mismatched `redirectUri`                                   |
| `upstream_timeout`              | Google did not answer in time                    | Upstream incident; raise `timeoutMs` if your network is slow                                   |
| `missing_sub` / `missing_email` | ID token lacks required claims                   | OAuth scopes didn't grant `email` permission; double-check Google Cloud Console consent screen |
| `issuer_mismatch`               | Discovery names another issuer                   | `oidcBaseUrl` does not lead to the provider it claims; check the URL                           |
| `id_token_invalid`              | The ID token failed a check; see `reason`        | Clock skew (`exp`), wrong `clientId` (`aud`), or a token that did not come from Google         |
| `email_not_verified`            | Google has not verified the account email        | Ask the user to verify the address with Google, or set `requireVerifiedEmail: false`           |
| OIDC discovery `403` / `404`    | `oidcBaseUrl` wrong                              | If overriding, ensure the URL serves `/.well-known/openid-configuration`                       |

## License

Apache-2.0, see [LICENSE](./LICENSE).
