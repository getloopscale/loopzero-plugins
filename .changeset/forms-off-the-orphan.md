---
'@getloopscale/loopzero-plugin-forms': minor
---

`LoopZeroForm` takes its `useAction` from `loopzero/client` instead of `@getloopscale/loopzero-react`.

`@getloopscale/loopzero-react` has one version, published once in June, no `repository` field pointing at source, and a `@getloopscale/loopzero-sdk ^1.1.0` peer while npm serves 4.x. Because this package required it, installing forms alongside a current SDK produced an unmet peer that nobody had a path to fix — the package cannot be patched by anyone.

The hook now ships in the framework itself (loopzero 0.52.1), beside the action protocol that always described itself as the contract for `defineAction` + `useAction`. The peer moves accordingly: `@getloopscale/loopzero-react >=1.1.0` becomes `loopzero >=0.52.1`, which every consumer of a `<LoopZeroForm>` already has by definition — the `action` it takes comes from loopzero's own `@loopzero/actions` virtual module.

Behaviour is unchanged. A validation failure still arrives with its `fields` map and still reaches react-hook-form through `setError`; the framework hook returns the protocol's own `ActionInputError` rather than a plain object, and `LoopZeroForm` reads `fields` by shape, not by class.
