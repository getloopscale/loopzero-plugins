---
'@getloopscale/loopzero-auth-github': patch
'@getloopscale/loopzero-auth-google': patch
---

Check the OAuth callback `state` with loopzero's constant-time `verifyOAuthState`. An empty `state` or an empty stored state is now rejected with `state_mismatch`.
