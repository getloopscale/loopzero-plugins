---
'@getloopscale/loopzero-plugin-canvas': minor
'@getloopscale/loopzero-plugin-forms': minor
---

Migrate the generic UI primitives to `@getloopscale/ui`, completing the `@getloopscale/loopzero-ui` v1 split.

`@getloopscale/loopzero-ui@1.0.0` moved its 54 non-AI components to `@getloopscale/ui` and became AI-exclusive. These two packages never ran that migration, so they kept importing `Alert`, `Button`, `CodeBlock`, `CopyButton`, `DropdownMenu`, `FormField` and `Tooltip` from `@getloopscale/loopzero-ui`, where those symbols no longer exist. Both were published broken: importing `@getloopscale/loopzero-plugin-canvas/ui` or `<LoopZeroField>` failed to resolve, and the workspace had `typecheck` (10 errors), `build` (DTS) and 4 test suites red.

`DiffViewer` stays on `@getloopscale/loopzero-ui` — it is an AI component and did not move.

**Action required:** install `@getloopscale/ui` (`>=0.22.0 <1`) alongside `@getloopscale/loopzero-ui`. It is a required peer of `@getloopscale/loopzero-plugin-canvas` and an optional one of `@getloopscale/loopzero-plugin-forms` (only the styled `<LoopZeroField>` tier needs it; the `useLoopZeroField()` headless hook stays peer-free).
