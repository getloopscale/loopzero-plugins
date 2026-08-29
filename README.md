# loopzero-plugins

> Official first-party plugins for the [LoopZero](https://github.com/getloopscale/loopzero) framework.

## These are FRAMEWORK plugins

Everything in this repository extends a `loopzero` **application** — routes, UI, devtools, CLI
verbs. Installing one of these does nothing for an agent.

The agent has its own, unrelated plugin system in `@getloopscale/loopzero-sdk`: `PermissionPlugin.create(…)`,
`Handoff.asPlugin(…)`, passed as `Agent.create({ plugins: [ … ] })`. Same word, different layer,
different registration. That option additionally has two mutually exclusive forms — an array of
code plugins, or `{ enabled: [...] }` selecting plugins discovered under `.loopzero/plugins/` — and
the SDK's README explains why `agent.pluginsManager` can read empty while a plugin is working.

## Status

**11 first-party plugins shipped.** Three auth providers (`auth-github`, `auth-google`,
`auth-magic-link`) plus eight capability plugins (`plugin-canvas`, `plugin-copilot`,
`plugin-realtime`, `plugin-db-drizzle`, `plugin-email`, `plugin-forms`, `plugin-payments`,
`plugin-voice`). The four that consume `@getloopscale/loopzero-sdk` build against `^2.18.0`; the rest
integrate through `loopzero` or through React alone.

The demand gates that govern **future** plugins beyond these 11 are below, under
[How to propose a plugin](#how-to-propose-a-plugin).

## What's already in LoopZero core (don't propose these as plugins)

Many things that became Fastify-style plugins are **direct primitives** in LoopZero:

| Need                                  | LoopZero primitive                          |
| ------------------------------------- | ------------------------------------------ |
| Security headers (CSP/HSTS/X-Frame)   | Built-in via security-hardening defaults   |
| Cookies                               | `getCookie` / `setCookie` / `deleteCookie` |
| Rate limit                            | `createRateLimiter` + pluggable store      |
| Multipart upload                      | `parseRequestBody` + busboy                |
| Postgres                              | `usePostgres` + `StorageManager`           |
| Redis                                 | `useRedis` + `StorageManager`              |
| KV (Redis/S3/CF KV/Vercel KV/…)       | `useUnstorage` (20+ unstorage drivers)     |
| SQL non-PG (libSQL/D1/MySQL/SQLite)   | `useDatabase` (db0 connectors)             |
| Any custom client (Mongo/DynamoDB/…)  | `useStorage<T>` generic                    |
| WebSocket                             | `defineWebSocket`                          |
| Cron                                  | `defineCron`                               |
| Webhooks                              | `defineWebhook`                            |
| OpenAPI generation                    | Auto from `defineRoute` + Zod              |
| Auth (PKCE/OAuth state/TOTP/sessions) | RFC-aligned primitives in core             |

## Realistic plugin candidates (NOT shipping yet)

The list below is **hypothetical**. Each item will only become a real package when it passes the gates above.

- `@getloopscale/loopzero-plugin-cors` — CORS middleware (real gap in core)
- `@getloopscale/loopzero-plugin-sentry` — Error tracking
- `@getloopscale/loopzero-plugin-otel` — OpenTelemetry exporter (LoopZero has trace context but no exporter)
- `@getloopscale/loopzero-plugin-stripe-webhooks` — Stripe signature verification sugar over `defineWebhook`
- `@getloopscale/loopzero-plugin-resend` — Email helpers for Resend
- `@getloopscale/loopzero-plugin-clerk` / `-auth0` / `-workos` — Hosted auth bridges
- `@getloopscale/loopzero-plugin-i18n` — Internationalization
- `@getloopscale/loopzero-plugin-feature-flags` — GrowthBook / LaunchDarkly bridges
- `@getloopscale/loopzero-plugin-inngest` / `-trigger-dev` — Workflow engine bridges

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
- [@getloopscale/loopzero-ui](https://github.com/getloopscale/loopzero-ui) — AI-native React component library (chat + coding-agent surfaces); depends on [@getloopscale/ui](https://www.npmjs.com/package/@getloopscale/ui) for generic primitives + cloud-ops components
