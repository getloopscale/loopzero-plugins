/**
 * @getloopscale/loopzero-plugin-db-drizzle — runtime types.
 *
 * Per plan p5-plugin-db-drizzle v1.0. LoopZeroPlugin shape is structurally
 * declared here to keep peerDep on `loopzero` minimal — at runtime the
 * plugin runner inside loopzero accepts any object with this shape via
 * duck-typing. When loopzero is installed alongside, its LoopZeroPlugin type
 * is assignable to this one.
 */

import type { LoopZeroApp, LoopZeroPlugin } from '@getloopscale/loopzero/server'

import type { ResolvedDrizzleDbOptions } from './options.js'

export type { LoopZeroApp, LoopZeroPlugin }

// A locally invented `LoopZeroPluginApp` used to live here, declaring
// `registerModule`, `registerCliCommand`, `registerDevtoolsTab` and
// `hasCliCommand`. None of the four exists on the framework's `LoopZeroApp`, and it
// type-checked anyway because TypeScript is structural (#42). Worse than in the
// sibling packages: this plugin's `register()` actually CALLED them, so the
// documented CLI verbs and devtools tab were a silent no-op (#43).
//
// `import type` is erased at build, so importing the real contract costs nothing
// at runtime and the compiler checks it.

/**
 * The plugin shape this package emits. Mirrors loopzero's `LoopZeroPlugin` SDK
 * (ADR-0008 in loopzero) but kept local to avoid runtime coupling.
 */
export interface DrizzleDbPlugin extends LoopZeroPlugin {
  readonly name: '@getloopscale/loopzero-plugin-db-drizzle'
  readonly kind: 'db'
  readonly options: ResolvedDrizzleDbOptions
  register: (app: LoopZeroApp) => void
}
