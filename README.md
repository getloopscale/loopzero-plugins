# loopzero-plugins

> Official first-party plugins for the [LoopZero](https://github.com/getloopscale/loopzero) framework.

## Status

**Empty by design.** Per [ADR-0008](https://github.com/getloopscale/loopzero/blob/main/docs/adr/0008-loopzeroplugin-is-the-canonical-sdk.md) and CLAUDE.md macro-roadmap R0.6.5, the LoopZero team waits for genuine community demand before shipping plugins. The first plugin lands when it has **all** of:

- 1+ app in production using it
- 3+ GitHub issues / discussions requesting it
- Doesn't duplicate a primitive that already exists in LoopZero core
- <100 LOC OR <1 week of maintenance per year (single-maintainer reality)
- Tests + fixture project

This repo is the **container** ready to receive the first plugin when those gates clear. Until then: zero packages, zero promises.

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

1. Open a discussion at [getloopscale/loopzero](https://github.com/getloopscale/loopzero/discussions) titled `[plugin proposal] <name>`.
2. Show: real production use case, 3+ requests from others, why it can't be a core primitive.
3. If accepted, a maintainer creates the package in this repo's `packages/`.

## How to ship a community plugin (no gates, no permission required)

Use the naming convention `@<your-scope>/loopzero-plugin-<name>` (e.g., `@acme/loopzero-plugin-stripe`). Publish wherever. Add a `loopzero-plugin` keyword in `package.json`. Eventually a "community plugins" page in LoopZero docs will link verified ones.

See [`docs/concepts/plugins.md`](https://github.com/getloopscale/loopzero/blob/main/docs/concepts/plugins.md) §7 for the full plugin authoring guide.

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
- [@getloopscale/loopzero-ui](https://github.com/getloopscale/loopzero-ui) — React component library
