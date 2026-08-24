---
'@getloopscale/loopzero-plugin-forms': patch
---

The README described a headless tier that cannot be reached. It now describes what the package does.

`@getloopscale/ui` was listed as **optional** while `package.json` declares it a required peer, and the
"Gotchas" section said `<LoopZeroField>` *"throws at first render … not at module import"*. Measured
against a real consumer layout, neither holds:

```
import('@getloopscale/loopzero-plugin-forms')        -> ERR_MODULE_NOT_FOUND: Cannot find package '@getloopscale/ui'
import('@getloopscale/loopzero-plugin-forms/react')  -> ERR_PACKAGE_PATH_NOT_EXPORTED
```

The package declares exactly one export, and the barrel reaches `<LoopZeroField>`, which imports
`@getloopscale/ui` at module scope. So the failure happens when the module graph loads. `useLoopZeroField` is
not an escape hatch from it — there is no second entry point to reach.

**No behaviour changed.** What changed is that the documentation says so, the version range matches
the manifest, and a consumer test pins it, so the day a headless entry point exists the test fails
and asks to be updated.

Why one was not added here: `<LoopZeroForm>` imports `<LoopZeroField>` to build the `LoopZeroForm.Field`
compound, so the barrel reaches it either way, and `splitting: false` would duplicate
`LoopZeroFormContext` and hand a consumer two React contexts — which is what reverted the earlier
attempt. Whether to build one anyway is a decision about the published surface, and it is recorded
rather than made.
