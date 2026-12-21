# loopzero-auth-jwt

Bearer JWT verification for a LoopZero app. A token your identity provider issued arrives as
`Authorization: Bearer <jwt>`; this package checks it against the provider's published key set and
turns it into `ctx.subject`. One runtime dependency, [`jose`](https://www.npmjs.com/package/jose).

## Install

```bash
pnpm add loopzero-auth-jwt loopzero
```

Agent endpoints answer 401 for a refused token from `loopzero` 0.18.2 on. Earlier versions answer
500 there; file routes and actions answer 401 on every version.

## Usage

```ts
// server/auth/jwt.ts
import { auth0, defineJwtAuth } from 'loopzero-auth-jwt'

export const jwt = defineJwtAuth(
  auth0({ domain: 'acme.us.auth0.com', audience: 'https://api.acme.example' }),
)
```

```ts
// server/context.ts
import { jwt } from './auth/jwt.js'

export async function createContext({ request }: { request: Request }) {
  // null without a bearer token; throws a 401 for a token that does not verify.
  return { subject: await jwt.subjectOf(request) }
}
```

```ts
// agents/support.ts
import { jwt } from '../server/auth/jwt.js'

export const policy = jwt.requireScopes('agents:run')
```

A refused token throws `JwtRejectedError` (`code: 'AUTH_REQUIRED'`, `status: 401`) and logs one line
with the reason: `expired`, `not_yet_valid`, `wrong_issuer`, `wrong_audience`, `unknown_key`,
`bad_signature`, `algorithm_not_allowed`, `malformed`, `missing_subject` or `claim_invalid`. The
token itself is never logged. Pass `onReject` to send the reason somewhere else.

A key set that cannot be read throws `JwksUnavailableError`. That is an outage on your side, so it
answers 500, not 401: a client told 401 would throw its token away while the provider is down.

## Presets

Each preset returns the options for `defineJwtAuth`. Spread it to change one:
`defineJwtAuth({ ...okta({ issuer }), clockToleranceSeconds: 30 })`.

| Preset       | Arguments                                      | What it checks besides signature, `iss` and `exp`         | Subject                                              |
| ------------ | ---------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------- |
| `auth0`      | `domain`, `audience`                           | `aud`                                                     | tenant `org_id`, scopes `scope` and `permissions`    |
| `clerk`      | `frontendApiUrl`, `authorizedParties`          | `azp` among `authorizedParties` (tokens carry no `aud`)   | tenant `o.id`, role `o.rol`, scopes `o.per`          |
| `supabase`   | `url`                                          | `aud` is `authenticated`                                  | no roles: `role` is the Postgres role                |
| `firebase`   | `projectId`                                    | `aud` is the project id, RS256 only                       | tenant `firebase.tenant`                             |
| `workos`     | `clientId`                                     | `client_id` (tokens carry no `aud`)                       | tenant `org_id`, roles `roles`, scopes `permissions` |
| `okta`       | `issuer`, `audience` (default `api://default`) | `aud`, RS256 only                                         | roles `groups`, scopes `scp`                         |
| `cognito`    | `region`, `userPoolId`, `clientId`, `tokenUse` | `token_use`, and `client_id` (access) or `aud` (ID token) | roles `cognito:groups`                               |
| `betterAuth` | `baseUrl`                                      | `aud` is the base URL                                     | scopes and roles from `scope` and `roles`            |

`betterAuth` is tested against tokens the Better Auth library issued, and `supabase` against tokens
from the Supabase Auth server in a container. The other six were written from each provider's
documentation and have not been run against a live tenant. Open an issue if one of them refuses a
token your provider issued.

A Supabase project that still signs with the legacy HS256 secret publishes no key, so it cannot be
verified here. Move it to asymmetric signing keys first.

## Without a preset

```ts
const jwt = defineJwtAuth({
  issuer: 'https://id.example.com/',
  audience: 'https://api.example.com', // or null, with the check your provider documents below
  jwksUrl: 'https://id.example.com/.well-known/jwks.json', // default: <issuer>/.well-known/jwks.json
  algorithms: ['RS256'], // default: RS256, PS256, ES256 and EdDSA
  requireClaims: { tid: (value) => value === 'tenant-1' },
  mapClaims: (claims) => ({ tenant: String(claims.tid), roles: [], scopes: [] }),
})
```

`defineJwtAuth` refuses at startup what could accept a forged or foreign token: no issuer, no
decision about the audience, a key set over plain http (loopback hosts excepted, for local
development), and `none` or any HMAC algorithm.

The key set is cached and read again when a token names a key it does not hold, so a provider can
rotate keys without a restart. Defaults follow `jose`: 30 seconds between reads, 10 minutes of
cache, a 5 second timeout. Change them with `jwks: { cooldownMs, cacheMaxAgeMs, timeoutMs }`.

## Policies

`requireScopes(...scopes)` admits a subject from this verifier that holds every scope.
`requireAnyRole(...roles)` admits one that holds at least one role. A subject from a session or
from another verifier is refused, so a claim cannot be carried in from elsewhere.

## License

Apache-2.0
