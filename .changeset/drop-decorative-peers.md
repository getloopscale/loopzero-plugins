---
'@getloopscale/loopzero-plugin-canvas': patch
'@getloopscale/loopzero-plugin-copilot': patch
'@getloopscale/loopzero-plugin-db-drizzle': patch
'@getloopscale/loopzero-plugin-payments': patch
'@getloopscale/loopzero-plugin-realtime': patch
---

Seven `@getloopscale/loopzero-*` peer dependencies that no package imported are removed.

Each appeared in the source only inside comments — several of them in comments explaining the
structural shape chosen precisely to AVOID depending on the package, and one in
`plugin-payments` stating outright that "plugin doesn't take a peerDep on a specific
@getloopscale/loopzero-orm version". A peer nobody imports is not inert: it drags its own dependency tree into
the consumer's resolution, which is how `@getloopscale/loopzero-plugin-forms` became impossible to install
with npm (#64).

Removed: `@getloopscale/loopzero-sdk` from plugin-canvas and plugin-realtime, `@getloopscale/loopzero-orm` from
plugin-db-drizzle and plugin-payments, and `@getloopscale/loopzero-plugin-canvas`, `@getloopscale/loopzero-plugin-voice` and
`@getloopscale/loopzero-ui` from plugin-copilot. Nothing imported them, so no consumer code changes.
