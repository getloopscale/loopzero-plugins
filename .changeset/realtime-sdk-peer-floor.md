---
'@getloopscale/loopzero-plugin-realtime': patch
---

The `@getloopscale/loopzero-sdk` peer floor is now `>=5.12.1`. Earlier sdk releases (such as 4.54.0) have no `defineSubscription` in `@getloopscale/loopzero-sdk/subscription`, which the plugin and its README use.
