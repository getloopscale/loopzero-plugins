# loopzero-auth-access

Who may sign in to a LoopZero app, and what they may reach once inside. It sits behind
`defineAuth` from `loopzero-sdk/server/auth` and works with `loopzero-auth-github`,
`loopzero-auth-google` or any provider that returns the same profile shape.

- One **owner**: several accounts (GitHub ids, verified Google emails) that all sign in as the
  same subject, `owner`.
- Invited **members**, with a role per scope (a project, a workspace). The app keeps them in its
  own database behind a `MemberDirectory`.
- **Service tokens** for calls from another service: scoped, stored only as a SHA-256 hash, two
  active per service so a token can be rotated without downtime.

## Install

```bash
pnpm add loopzero-auth-access loopzero-sdk loopzero
```

Peer dependencies: `loopzero-sdk` and `loopzero`, both `>=0.1.0 <1.0.0`.

## Usage

<!-- doc-example: partial -->

```ts
// server/auth/index.ts
import { Auth } from 'loopzero-sdk/server/auth'
import { github } from 'loopzero-auth-github'
import { google } from 'loopzero-auth-google'
import { defineAccess, signInCallback, type AccessSession } from 'loopzero-auth-access'

export const access = defineAccess<'viewer' | 'editor'>({
  owners: {
    github: { ids: [1024] }, // numeric ids: a login can change hands after a rename
    google: { emails: ['owner@example.com'] }, // only when Google reports it verified
  },
  members: teamDirectory, // your MemberDirectory over your own tables
  roles: ['viewer', 'editor'], // weakest first
  onRefused: ({ provider, who, reason }) => console.warn('sign-in refused', provider, who, reason),
  serviceTokens: [
    { name: 'publisher', hash: process.env.PUBLISHER_TOKEN_HASH!, scopes: ['videos:create'] },
  ],
})

export const auth = Auth.create<AccessSession>({
  session: sessions,
  providers: [
    github({ /* ... */ allowSignup: false }),
    google({
      /* ... */
    }),
  ],
  onSignIn: access.onSignIn,
})

// server/routes/auth/github/callback.ts
const finish = signInCallback({ auth, provider: 'github' }) // errors go to /login?error=github_<code>
export const GET = route()
  .policy('public') // the visitor has no session yet; signing in is what gives them one
  .csrf(false) // the provider redirects here; state and PKCE protect the flow
  .handler(({ request }) => finish(request))
  .build()
```

Build the subject once per request, then guard routes with the policies:

<!-- doc-example: partial -->

```ts
// server/context.ts
const subject =
  access.serviceSubject(request.headers.get('authorization')) ??
  access.subjectOf(await sessions.getSession(request))

// server/routes/projects/[projectId]/edit.ts
export const POST = route()
  .policy(access.inScope('editor', ({ params }) => (params as { projectId: string }).projectId))
  .handler(/* ... */)
  .build()

// server/routes/videos/index.ts
export const POST = route().policy(access.service('videos:create')).handler(/* ... */).build()
```

| Policy                         | Who passes                                                       |
| ------------------------------ | ---------------------------------------------------------------- |
| `access.ownerOnly`             | the owner                                                        |
| `access.signedIn`              | the owner and any member                                         |
| `access.inScope(min, scopeOf)` | the owner, and members whose role in the scope is at least `min` |
| `access.service(scope)`        | a service whose configured scopes include `scope`                |

`access.visibleScopes(subject)` answers `null` for the owner (everything), the member's scopes for
a member and `[]` for anyone else, for filtering lists.

## Sign-in rules

1. A Google account whose email is not verified is refused with `email_not_verified`, even when the
   address is on the owner list.
2. An account on the owner list signs in as `{ kind: 'owner' }`.
3. Otherwise `members.memberOf(identity)` is asked; a member id signs in as
   `{ kind: 'member', memberId }`.
4. Anyone else is refused with `not_allowed`.

A refusal calls `onRefused` and throws `AccessRefusedError` (with `code` and `provider`), so
`defineAuth` creates no session. `onRefused` gets `github:<id>` or a masked email such as
`o***@example.com`, never the full address.

`defineAccess` throws `AccessConfigError` at startup for a configuration that could let the wrong
person in: no owner at all, an owner id that is not a positive integer, or a malformed service
token entry.

## Service tokens

Create a token and its hash:

```bash
node --input-type=module -e "import { createServiceToken } from 'loopzero-auth-access'; console.log(createServiceToken())"
```

Give the `token` to the calling service, which sends it as `Authorization: Bearer <token>`. Put
only the `hash` in this app's configuration. Nothing can show the token again; lose it and create
another.

To rotate, add the new hash next to the old one under the same `name` (both with the same
scopes), move the caller to the new token, then remove the old hash. A third hash under one name is
refused. Tokens shorter than 32 characters never match, and every configured hash is compared in
constant time on each request. The subject of a call is `service:<name>`, which is what an audit
trail records.

`bearerMatches(given, expected)` covers the simpler case of one plain machine token in an
environment variable, compared in constant time.

## License

Apache-2.0, see [LICENSE](./LICENSE).
