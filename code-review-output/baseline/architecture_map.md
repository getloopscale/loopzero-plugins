# Architecture Map — loopzero-plugins

Generated: 2026-06-11 | Phase 1 (baseline)

## Overview

```
loopzero-plugins-monorepo (pnpm workspaces)
|
+-- packages/
|   +-- auth-github/          @getloopscale/loopzero-auth-github        (OAuth 2.0 provider)
|   +-- auth-google/          @getloopscale/loopzero-auth-google         (OIDC provider)
|   +-- auth-magic-link/      @getloopscale/loopzero-auth-magic-link     (email token provider)
|   +-- plugin-canvas/        @getloopscale/loopzero-plugin-canvas        (artifact protocol + UI)
|   +-- plugin-copilot/       @getloopscale/loopzero-plugin-copilot       (AI copilot runtime)
|   +-- plugin-db-drizzle/    @getloopscale/loopzero-plugin-db-drizzle    (Drizzle ORM integration)
|   +-- plugin-email/         @getloopscale/loopzero-plugin-email          (email sending)
|   +-- plugin-forms/         @getloopscale/loopzero-plugin-forms          (form validation + hooks)
|   +-- plugin-payments/      @getloopscale/loopzero-plugin-payments       (Stripe payments)
|   +-- plugin-realtime/      @getloopscale/loopzero-plugin-realtime       (WebSocket/Yjs rooms)
|   +-- plugin-voice/         @getloopscale/loopzero-plugin-voice          (STT + TTS)
```

## Dependency Direction

All packages depend on `@getloopscale/loopzero-sdk` (the core framework) via peer dependencies.
Inter-plugin dependencies exist via bridge modules:

- plugin-copilot -> plugin-canvas (canvas-bridge.ts)
- plugin-copilot -> plugin-voice (voice-bridge.ts)
- plugin-copilot -> plugin-realtime (via room bindings)
- auth-magic-link -> plugin-email (optional integration for sending magic-link emails)

## Entry Point Architecture

Each plugin follows the LoopZero plugin shape pattern:
- Factory function (`defineX`, `drizzleDb`, `voicePlugin`) returning a `LoopZeroPlugin` descriptor
- Provider interface (DIP) for extensibility (EmailProvider, RealtimeProvider, AuthProvider)
- Server-only barrel (`.`) and optional client-side barrel (`./ui`, `./react`)

## Build Pipeline

```
TypeScript source -> tsup (ESM, .d.ts) -> dist/
Tests: Vitest
Versioning: Changesets (@changesets/cli)
```
