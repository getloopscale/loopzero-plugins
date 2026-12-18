# loopzero-auth-access

## 0.1.0

### Minor Changes

- 15c4179: First release of `loopzero-auth-access`, which decides who may sign in and what they may reach. `defineAccess` takes the owner accounts (GitHub numeric ids, verified Google emails), an optional `MemberDirectory` with ordered roles, and service tokens. It returns `onSignIn` for `defineAuth`, the route policies `ownerOnly`, `signedIn`, `inScope(min, scopeOf)` and `service(scope)`, and `subjectOf`, `serviceSubject` and `visibleScopes` for the request context. A refused sign-in throws `AccessRefusedError` with `not_allowed` or `email_not_verified` and calls `onRefused` with a masked email. `signInCallback` ends every OAuth callback on a page and clears the transaction cookie on failure. Service tokens are stored as SHA-256 hashes, compared in constant time, limited to two per service for rotation, and created with `createServiceToken`.
