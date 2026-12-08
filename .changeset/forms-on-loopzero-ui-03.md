---
"loopzero-plugin-forms": minor
---

`LoopZeroField` renders the `FormField` from `loopzero-ui`, which ships it since 0.3. `@getloopscale/ui` is no longer a peer dependency; `loopzero-ui` `>=0.3.0 <1.0.0` takes its place as the required peer, for the same reason: the package's one entry point imports it at module scope.
