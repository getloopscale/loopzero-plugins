---
'loopzero-plugin-canvas': minor
---

`defineArtifactTool` takes `store`. With it, publishing an id that is already stored reaches `onPublish` with the next version. Without it the second publish failed as a duplicate, and the tool's description no longer promises otherwise ([#6](https://github.com/getloopscale/loopzero-plugins/issues/6)).
