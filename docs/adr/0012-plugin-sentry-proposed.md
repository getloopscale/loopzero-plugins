# 0012. `@getloopscale/loopzero-plugin-sentry` — error tracking bridge

- Status: proposed
- Date: 2026-05-27
- Target implementation start: ≤ 2 weeks after `@getloopscale/loopzero-plugin-cors@0.1.0` npm release
- Target ship: 2026-Q3

## Context

[ADR-0011 (LoopZero core)](https://github.com/getloopscale/loopzero/blob/main/docs/adr/0011-moderate-plugin-roadmap-strategy.md) D4 commits to shipping `@getloopscale/loopzero-plugin-sentry` as the second first-party plugin (after CORS). This stub ADR registers the commitment + target dates and captures open questions to be resolved when work starts.

This ADR is intentionally **light** — it documents WHAT we'll build and WHEN, not HOW. A full implementation ADR (D1..DN with rationale + consequences) will replace this file when the implementation PR opens.

## Decision (to be drafted at implementation time)

A plugin that bridges LoopZero's error path to [Sentry](https://sentry.io):

- Captures unhandled errors via `onError` hook
- Attaches request context (URL, method, user agent, request ID) via `onRequest`
- Configurable via `loopzero.config.ts > plugins: [sentry({ dsn, environment, ... })]`
- Sentry Node SDK as optional peer-dep (not bundled)

## Open questions (to resolve at implementation time)

1. **Which Sentry SDK?** `@sentry/node` is the obvious choice; `@sentry/browser` doesn't fit (LoopZeroPlugin is server-only). Confirm at implementation start.
2. **Source maps integration.** Sentry's source maps require upload at build time. Does `loopzero build` need a hook for source-map upload? Or is this a user-side build-step concern?
3. **Sample rate config.** Pass-through to Sentry's `tracesSampleRate`, or wrap with a LoopZero-typed config? Pass-through is simpler.
4. **Performance tracing.** Sentry supports performance traces (spans). Does the plugin add a LoopZero-side wrapper around route handlers, or rely on Sentry's auto-instrumentation? Auto-instrumentation likely covers Node's http module.
5. **Privacy / PII scrubbing.** Default config should redact common PII (Authorization headers, cookies). What's the redaction surface?
6. **OpenTelemetry overlap.** A future `@getloopscale/loopzero-plugin-otel` (demand-gated) might overlap. Should sentry plugin emit via OTel SDK and let users wire Sentry's OTel collector? Or use Sentry SDK directly? Decision pending OTel demand signal.

## Status notes

This ADR is **intentionally light** — full structure (Context, Decision, Considered alternatives, Consequences with `**Rationale:**` + `**Consequences:**` per decision) lands with the implementation PR. Until then, the open questions above represent the design surface to resolve.

## Related ADRs

- [ADR-0011 (LoopZero core)](https://github.com/getloopscale/loopzero/blob/main/docs/adr/0011-moderate-plugin-roadmap-strategy.md) — moderate plugin roadmap; commits to this plugin with temporal gate (≤ 2 weeks)
- [ADR-0008 (LoopZero core)](https://github.com/getloopscale/loopzero/blob/main/docs/adr/0008-loopzeroplugin-is-the-canonical-sdk.md) — `LoopZeroPlugin` is the SDK this plugin uses
- ADR-0013 (sibling) — `@getloopscale/loopzero-plugin-i18n` (proposed)

## References

- Sentry Node SDK — https://docs.sentry.io/platforms/node/
- LoopZero roadmap entry — [`ROADMAP.md`](../../ROADMAP.md) → Committed table
