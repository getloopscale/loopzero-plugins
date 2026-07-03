---
"@getloopscale/loopzero-auth-github": patch
"@getloopscale/loopzero-auth-google": patch
"@getloopscale/loopzero-auth-magic-link": patch
"@getloopscale/loopzero-plugin-canvas": patch
"@getloopscale/loopzero-plugin-copilot": patch
"@getloopscale/loopzero-plugin-realtime": patch
---

Align the plugin cluster to the hardened `@getloopscale/loopzero-sdk` 2.18.0 Harness (ecosystem M6). Bumped the `@getloopscale/loopzero-sdk` peer + dev dependency from the stale 1.x ranges (`>=1.6.0` / `>=1.0.0` / `>=1.7.0` / `npm:@getloopscale/loopzero-sdk@next`) to `^2.18.0` / `>=2.18.0`. The consumed surface (`AuthProvider` / `AuthResult` / `OAuthTransaction` from `@getloopscale/loopzero-sdk/server/auth`; `subscribe` for realtime) is stable across 1.x→2.x, so the alignment is a pin bump, not a migration. Also removed the phantom `@getloopscale/loopzero-plugin-rate-limit` peer dependency from `plugin-copilot` (no such package exists; its rate-limit config is a type-only opt-in — `no-stubs-no-mocks-no-wired` clean). Validated: all 11 packages typecheck + build + test green against 2.18.0 (661 tests).
