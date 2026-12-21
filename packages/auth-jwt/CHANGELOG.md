# loopzero-auth-jwt

## 0.1.0

### Minor Changes

- cea98d6: First release of `loopzero-auth-jwt`, which verifies a bearer JWT from an identity provider and turns it into `ctx.subject`. `defineJwtAuth` checks the signature against the provider's JWKS (cached, read again for an unknown key so a rotation needs no restart), `iss`, `aud`, `exp` and `nbf` with a clock tolerance, and accepts only asymmetric algorithms. `subjectOf(request)` answers `null` without a bearer token and throws `JwtRejectedError` (401, `AUTH_REQUIRED`) for one that does not verify, logging the reason and never the token. An unreadable key set throws `JwksUnavailableError` instead of a 401. `requireScopes` and `requireAnyRole` are route policies over the subject. Presets fill in the issuer, audience, key set and claim mapping for Auth0, Clerk, Supabase, Firebase, WorkOS, Okta, Cognito and Better Auth; Better Auth and Supabase are tested against tokens their own software issued, the other six only against the provider's documentation (#19).
