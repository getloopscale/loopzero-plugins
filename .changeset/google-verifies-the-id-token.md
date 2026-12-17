---
'loopzero-auth-google': minor
---

The provider verifies the ID token and builds the profile from its claims. It checks the signature against the keys at the discovery `jwks_uri`, then `iss`, `aud` and `exp`, and the `nonce` when the transaction carries one. A failure throws `GoogleAuthError` with `code: 'id_token_invalid'` and a `reason` naming the check. The userinfo endpoint is no longer called.

Other new checks: a discovery document must name the issuer it was fetched for (`issuer_mismatch`), and a token response without an `id_token` throws `missing_id_token`. The authorization URL now carries `prompt=select_account`, which the new `prompt` option changes.

Breaking for apps that accepted unverified addresses: `requireVerifiedEmail` is on by default, so an account whose `email_verified` is not `true` throws `email_not_verified`. Set `requireVerifiedEmail: false` to keep the old behaviour and check the flag yourself.

New runtime dependency: `jose`, for the signature check.
