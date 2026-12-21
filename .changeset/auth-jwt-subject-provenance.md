---
"loopzero-auth-jwt": patch
---

`requireScopes` and `requireAnyRole` admit only a subject this verifier returned. A subject built by hand, or issued by another verifier for the same issuer, passed them when it carried `kind: 'jwt'` and the issuer. The subject and its lists are now frozen. (#20)

Other refusals tightened: a token without `exp`, a request with two `Authorization` values, a Bearer credential that is not one token after the scheme, and a Firebase token whose `auth_time` is missing or in the future are refused, a `requireClaims` check that throws counts as a failed check, and `defineJwtAuth` refuses an empty audience or a blank issuer at startup. The message of `JwtRejectedError` is `Bearer token rejected` for every reason, because the caller sees it; the reason stays on the error and in the log, and text from the token can no longer add a line to the log. (#19)
