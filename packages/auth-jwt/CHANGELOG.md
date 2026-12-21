# loopzero-auth-jwt

## 0.1.1

### Patch Changes

- b8c3c63: `requireScopes` and `requireAnyRole` admit only a subject this verifier returned. A subject built by hand, or issued by another verifier for the same issuer, passed them when it carried `kind: 'jwt'` and the issuer. The subject and its lists are now frozen. (#20)

  Other refusals tightened: a token without `exp`, a request with two `Authorization` values, a Bearer credential that is not one token after the scheme, and a Firebase token whose `auth_time` is missing or in the future are refused, a `requireClaims` check that throws counts as a failed check, and `defineJwtAuth` refuses an empty audience or a blank issuer at startup. The message of `JwtRejectedError` is `Bearer token rejected` for every reason, because the caller sees it; the reason stays on the error and in the log, and text from the token can no longer add a line to the log. (#19)

## 0.1.0

### Minor Changes

- cea98d6: First release of `loopzero-auth-jwt`, which verifies a bearer JWT from an identity provider and turns it into `ctx.subject`. `defineJwtAuth` checks the signature against the provider's JWKS (cached, read again for an unknown key so a rotation needs no restart), `iss`, `aud`, `exp` and `nbf` with a clock tolerance, and accepts only asymmetric algorithms. `subjectOf(request)` answers `null` without a bearer token and throws `JwtRejectedError` (401, `AUTH_REQUIRED`) for one that does not verify, logging the reason and never the token. An unreadable key set throws `JwksUnavailableError` instead of a 401. `requireScopes` and `requireAnyRole` are route policies over the subject. Presets fill in the issuer, audience, key set and claim mapping for Auth0, Clerk, Supabase, Firebase, WorkOS, Okta, Cognito and Better Auth; Better Auth and Supabase are tested against tokens their own software issued, the other six only against the provider's documentation (#19).
