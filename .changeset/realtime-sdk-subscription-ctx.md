---
'@getloopscale/loopzero-plugin-realtime': minor
---

Import `SubscriptionCtx` from `@getloopscale/loopzero-sdk/subscription` instead of mirroring it. `MountedSubscriptionCtx` is now a deprecated alias of it. `@getloopscale/loopzero-sdk` (`>=4.54.0`) is a new optional peer; the import is type-only.
