<p align="center">
  <img src="./assets/loopzero-plugins-header.png" alt="LoopZero Plugins, sign-in, payments and more, plugged into your app. 11 packages: 3 sign-in providers and 8 plugins." width="100%">
</p>

<h1 align="center">Sign-in, payments and more, plugged into your app.</h1>

<p align="center">
  First-party plugins for a <a href="https://github.com/getloopscale/loopzero">LoopZero</a> application: three sign-in providers and eight capability plugins.<br>
  Canvas, copilot, real-time, a Drizzle database layer, e-mail, forms, payments and voice.<br>
  They extend the app (routes, UI, devtools, CLI verbs). Installing one does nothing for an agent.
</p>

<p align="center">
  <a href="#these-are-framework-plugins"><strong>Framework plugins</strong></a> ·
  <a href="#status"><strong>Status</strong></a> ·
  <a href="#how-to-propose-a-plugin"><strong>Propose a plugin</strong></a> ·
  <a href="#versioning"><strong>Versioning</strong></a>
</p>

<p align="center">
  <a href="./LICENSE"><img alt="License" src="https://img.shields.io/badge/license-Apache--2.0-C4E34F?style=flat-square&labelColor=111415"></a>
  <a href="#status"><img alt="Status" src="https://img.shields.io/badge/status-beta-C4E34F?style=flat-square&labelColor=111415"></a>
</p>

<table>
  <tr>
    <td align="center"><strong>12</strong><br>packages</td>
    <td align="center"><strong>3</strong><br>sign-in providers</td>
    <td align="center"><strong>8</strong><br>capability plugins</td>
    <td align="center"><strong>Apache-2.0</strong><br>open source</td>
  </tr>
</table>

## These are FRAMEWORK plugins

Everything in this repository extends a `loopzero` **application** — routes, UI, devtools, CLI
verbs. Installing one of these does nothing for an agent.

The agent has its own, unrelated plugin system in `loopzero-sdk`: `PermissionPlugin.create(…)`,
`Handoff.asPlugin(…)`, passed as `Agent.create({ plugins: [ … ] })`. Same word, different layer,
different registration. That option additionally has two mutually exclusive forms — an array of
code plugins, or `{ enabled: [...] }` selecting plugins discovered under `.loopzero/plugins/` — and
the SDK's README explains why `agent.pluginsManager` can read empty while a plugin is working.

## Status

**12 first-party plugins.** Three auth providers (`auth-github`, `auth-google`,
`auth-magic-link`), the access rules that sit behind them (`auth-access`: owner, invited members
with roles per scope, scoped service tokens) and eight capability plugins (`plugin-canvas`, `plugin-copilot`,
`plugin-realtime`, `plugin-db-drizzle`, `plugin-email`, `plugin-forms`, `plugin-payments`,
`plugin-voice`). The four that consume `loopzero-sdk` build against `^2.18.0`; the rest
integrate through `loopzero` or through React alone.

The demand gates that govern **future** plugins beyond these 12 are below, under
[How to propose a plugin](#how-to-propose-a-plugin).

## What's already in LoopZero core (don't propose these as plugins)

Many things that became Fastify-style plugins are **direct primitives** in LoopZero:

| Need                                  | LoopZero primitive                                                                                                  |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Security headers (CSP/HSTS/X-Frame)   | Built-in via security-hardening defaults                                                                            |
| Cookies                               | `import { getCookie, setCookie, deleteCookie } from 'loopzero/server/http'`                                         |
| Rate limit                            | `import { createRateLimiter } from 'loopzero/server/rate-limit'`, with a pluggable store                            |
| Multipart upload                      | `import { parseRequestBody } from 'loopzero/server/http'` (busboy)                                                  |
| Postgres                              | `getStorageManager().usePostgres(dbName, factory)`                                                                  |
| Redis                                 | `getStorageManager().useRedis(serverName, factory)`                                                                 |
| KV (Redis/S3/CF KV/Vercel KV/…)       | `import { useUnstorage } from 'loopzero/server/storage'` (20+ unstorage drivers)                                    |
| SQL non-PG (libSQL/D1/MySQL/SQLite)   | `import { useDatabase } from 'loopzero/server/storage'` (db0 connectors)                                            |
| Any custom client (Mongo/DynamoDB/…)  | `getStorageManager().useStorage<T>(name, factory)`                                                                  |
| WebSocket                             | `import { websocket } from 'loopzero/server/define'`                                                                |
| Cron                                  | `import { defineCron } from 'loopzero/server/cron'`                                                                 |
| Webhooks                              | `import { defineWebhook } from 'loopzero/server/webhook'`                                                           |
| OpenAPI generation                    | `import { route } from 'loopzero/server/define'` + Zod, emitted by `loopzero openapi` (opt-in via `config.openapi`) |
| Auth (PKCE/OAuth state/TOTP/sessions) | RFC-aligned primitives in core                                                                                      |

Postgres, Redis and custom clients are methods of the `StorageManager` singleton, not standalone
exports. Each caches one client per name and calls its factory once:

```ts
import { getStorageManager, type PostgresFactory, type RedisFactory } from 'loopzero/server/storage'

declare const createPool: PostgresFactory // for example (server, db) => new pg.Pool({ ... })
declare const createRedis: RedisFactory // for example (config) => new Redis(config.url)

const storage = getStorageManager()
const pool = storage.usePostgres('main', createPool)
const redis = storage.useRedis('cache', createRedis)
const sessions = storage.useStorage('sessions', () => new Map<string, string>())

export { pool, redis, sessions }
```

`pnpm quality:doc-api` type-checks every import in the table and the example above against the
`loopzero` release pinned in the root `package.json`, so a rename in LoopZero fails this repository's
CI instead of reaching a reader.

## Realistic plugin candidates (NOT shipping yet)

The list below is **hypothetical**. Each item will only become a real package when it passes the gates above.

- `loopzero-plugin-cors` — CORS middleware (real gap in core)
- `loopzero-plugin-sentry` — Error tracking
- `loopzero-plugin-otel` — OpenTelemetry exporter (LoopZero has trace context but no exporter)
- `loopzero-plugin-stripe-webhooks` — Stripe signature verification sugar over `defineWebhook`
- `loopzero-plugin-resend` — Email helpers for Resend
- `loopzero-plugin-clerk` / `-auth0` / `-workos` — Hosted auth bridges
- `loopzero-plugin-i18n` — Internationalization
- `loopzero-plugin-feature-flags` — GrowthBook / LaunchDarkly bridges
- `loopzero-plugin-inngest` / `-trigger-dev` — Workflow engine bridges

## How to propose a plugin

1. Open an issue titled `[plugin proposal] <name>` on [getloopscale/loopzero](https://github.com/getloopscale/loopzero/issues).
2. Show: real production use case, 3+ requests from others, why it can't be a core primitive.
3. If accepted, a maintainer creates the package in this repo's `packages/`.

## How to ship a community plugin (no gates, no permission required)

Use the naming convention `@<your-scope>/loopzero-plugin-<name>` (e.g., `@acme/loopzero-plugin-stripe`). Publish wherever. Add a `loopzero-plugin` keyword in `package.json`. Eventually a "community plugins" page in LoopZero docs will link verified ones.

See the [plugin authoring guide](https://getloopscale.com/docs/plugins) for the full contract.

## Repository layout (when populated)

```
loopzero-plugins/
├── packages/
│   └── plugin-<name>/
│       ├── src/index.ts
│       ├── tests/index.test.ts
│       ├── package.json
│       ├── tsconfig.json
│       └── README.md
├── .changeset/        # per-package versioning
├── .github/workflows/ # CI per push, release on main
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── package.json
└── CHANGELOG.md
```

## Versioning

Per-package via [Changesets](https://github.com/changesets/changesets). Each package follows semver independently. Plugins declare LoopZero as a peer-dep with a range (`"loopzero": ">=0.5.0"`) and bump explicitly on LoopZero majors.

## License

MIT — same as the LoopZero core. See [LICENSE](./LICENSE).

## Related

- [LoopZero framework](https://github.com/getloopscale/loopzero) — the core
- [LoopZero SDK](https://github.com/getloopscale/loopzero-sdk) — agent runtime
- [loopzero-ui](https://github.com/getloopscale/loopzero-ui): React component library for agent interfaces (chat and coding-agent surfaces), with the generic primitives they are built from
