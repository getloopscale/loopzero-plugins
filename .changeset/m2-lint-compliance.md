---
"@getloopscale/loopzero-auth-github": patch
"@getloopscale/loopzero-auth-google": patch
"@getloopscale/loopzero-auth-magic-link": patch
"@getloopscale/loopzero-plugin-canvas": patch
"@getloopscale/loopzero-plugin-copilot": patch
"@getloopscale/loopzero-plugin-db-drizzle": patch
"@getloopscale/loopzero-plugin-email": patch
"@getloopscale/loopzero-plugin-forms": patch
"@getloopscale/loopzero-plugin-payments": patch
"@getloopscale/loopzero-plugin-realtime": patch
"@getloopscale/loopzero-plugin-voice": patch
---

Internal quality: bring every package to `pnpm lint --max-warnings=0` + `prettier`
compliance (437 pre-existing ESLint errors + workspace formatting). All fixes are
behavior-preserving — `require-await` resolved by returning `Promise.resolve(...)`
where a Promise contract is required, `no-unsafe-*` resolved with precise types
(no `any`), `unbound-method` via property-signatures / arrow wrappers. No public API
or runtime behavior changes; 665/665 tests remain green.
