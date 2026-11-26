# Contributing to loopzero-plugins

This repo is the **first-party plugin monorepo** for [LoopZero](https://github.com/getloopscale/loopzero). It is intentionally empty until the first plugin clears the gates below (per [ADR-0008](https://github.com/getloopscale/loopzero/blob/main/docs/adr/0008-loopzeroplugin-is-the-canonical-sdk.md) + CLAUDE.md macro-roadmap R0.6.5).

## Two contribution paths

### A — Propose a new first-party plugin

Open a **discussion** (not a PR) at [getloopscale/loopzero/discussions](https://github.com/getloopscale/loopzero/discussions) titled `[plugin proposal] <name>`. Include:

1. **Problem** — what need does this solve? Why isn't a LoopZero core primitive enough?
2. **Production evidence** — at least 1 app using a draft version (your own community package is fine)
3. **Demand signal** — link to 3+ issues / discussions / Slack threads requesting this
4. **Scope** — estimated LOC, dependencies, maintenance burden
5. **API sketch** — `definePlugin({...})` call signature + options interface

If accepted, a maintainer creates the package skeleton in `packages/plugin-<name>/`.

### B — Improve an existing first-party plugin

PRs welcome. Process:

1. Fork + clone
2. `pnpm install`
3. `pnpm changeset` (describe the user-facing change)
4. Make your change in `packages/plugin-<name>/`
5. `pnpm typecheck && pnpm lint && pnpm test && pnpm build`
6. Push + PR against `main`

CI runs all gates. Changesets bot opens a release PR; merging that publishes.

## First-party gates (re-stated from README)

A plugin earns its place in `@getloopscale/loopzero-plugin-*` only when ALL hold:

| Gate                                    | Verification                                                       |
| --------------------------------------- | ------------------------------------------------------------------ |
| 1+ app in production                    | Public link or attestation in proposal                             |
| 3+ requests                             | Issue/discussion links                                             |
| Not duplicating core                    | Reviewer check against `packages/loopzero/src/server/index.ts` exports |
| Maintainable (<100 LOC OR <1 week/year) | Reviewer estimation                                                |
| Tests + fixture                         | Required in the package PR                                         |

Plugins not meeting all five live in community space (`@<your-scope>/loopzero-plugin-<name>`).

## What CI does not cover: `.claude/`

If you edit anything under `.claude/`, **no gate in this repository will check it**, and that is by
design rather than by omission.

`.gitignore` excludes `.claude/` because the maintenance tooling installed there is a separate
product with its own repository — it is a dependency, not source. The consequence is worth stating
plainly, because it is invisible from a working tree where those files are sitting right in front of
you:

|                                                   | Present on your disk          | Present in a fresh clone | Checked by this CI |
| ------------------------------------------------- | ----------------------------- | ------------------------ | ------------------ |
| `packages/`, `tools/`, `scripts/`, `integration/` | yes                           | yes                      | yes                |
| `.claude/**`                                      | yes, if you installed the kit | **no**                   | **no**             |

Measured 2026-08-24: `git ls-files '*.py'` returns **0**, and no versioned file in this repository
invokes Python. So a Python check under `.claude/scripts/` cannot run here — not because a workflow
step is missing, but because neither the script nor the rule file it reads exists in the checkout a
runner gets.

**What this means for you.** A change to a rule, a skill or a script under `.claude/` is not
reviewed, not linted and not tested by opening a pull request here. It affects exactly the machine
it was typed on. To make it real, it has to reach the kit's own repository, which versions those
files and runs their tests in its own CI.

**What it does not mean.** The product is fully gated — see the table above and the `pnpm` scripts
in `package.json`. Nothing about `packages/` is best-effort.

## Package layout (when populated)

```
packages/plugin-<name>/
├── src/
│   └── index.ts              # default export: factory returning LoopZeroPlugin
├── tests/
│   ├── unit/<name>.test.ts   # unit tests (vitest)
│   └── fixtures/             # mini fixture proving end-to-end
├── package.json              # name: "@getloopscale/loopzero-plugin-<name>", peer-dep loopzero
├── tsconfig.json             # extends ../../tsconfig.base.json
├── tsup.config.ts            # build to dist/
├── README.md                 # usage example + options reference
└── CHANGELOG.md              # auto-managed by changesets
```

## Package boilerplate

Minimum `package.json`:

```json
{
  "name": "@getloopscale/loopzero-plugin-<name>",
  "version": "0.0.0",
  "type": "module",
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": { "types": "./dist/index.d.ts", "import": "./dist/index.js" }
  },
  "files": ["dist", "README.md", "LICENSE"],
  "scripts": {
    "build": "tsup src/index.ts --format esm --dts --clean",
    "test": "vitest run"
  },
  "peerDependencies": {
    "@getloopscale/loopzero": ">=0.5.0"
  },
  "publishConfig": {
    "access": "public"
  }
}
```

Minimum `src/index.ts`:

```ts
import { plugin, type LoopZeroPlugin } from '@getloopscale/loopzero/server'

export interface MyPluginOptions {
  // user-facing options
}

export default function myPlugin(options: MyPluginOptions = {}): LoopZeroPlugin {
  // `plugin(name)` synthesises `register(app)` from the hooks and decorations you
  // chain — you never write the imperative body.
  return plugin('@getloopscale/loopzero-plugin-<name>').decorateRequest('myPlugin', options).build()
}
```

## Code style

Same as LoopZero core: ESLint + Prettier + TypeScript strict. Run `pnpm format` before committing.

## License

By contributing you agree your contribution is MIT-licensed.

## Questions

Open a discussion at [getloopscale/loopzero](https://github.com/getloopscale/loopzero/discussions). For LoopZero framework bugs (not plugin bugs), use [getloopscale/loopzero/issues](https://github.com/getloopscale/loopzero/issues).
