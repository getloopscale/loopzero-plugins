---
'loopzero-plugin-voice': patch
---

The `/ui` components render in an app with no global `React`. The published files called `React.createElement` without importing it, so the first render threw `React is not defined` ([#15](https://github.com/getloopscale/loopzero-plugins/issues/15)).
