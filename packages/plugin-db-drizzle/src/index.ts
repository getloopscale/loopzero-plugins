/**
 * @getloopscale/loopzero-plugin-db-drizzle — standalone DB plugin (Form 4 Hybrid).
 *
 * Per plan p5-plugin-db-drizzle v1.0 + blueprint v1.0 (SHIPPABLE 98.8/100).
 *
 * Wraps @getloopscale/loopzero-orm + drizzle-kit behind a loopzero plugin-shape factory.
 * Re-exports orm's Repository / @InjectRepository / @Transactional / OrmModule
 * for single-import ergonomics. Adds:
 *
 * - `drizzleDb(opts): LoopZeroPlugin` factory with `kind: 'db'`
 * - 7 CLI verbs (`loopzero db <verb>`): generate/migrate/push/studio/reset/seed/check
 * - Devtools-tab opt-in (G4 overlay backward-compat)
 *
 * @public
 */

import { buildDbCommands } from "./cli/db.js";
import { buildDevtoolsTab } from "./devtools.js";
import { type DrizzleDbOptions, resolveOptions } from "./options.js";
import type { DrizzleDbPlugin, LoopZeroPluginApp } from "./types.js";

export type { DrizzleDbOptions, DrizzleDriver, ResolvedDrizzleDbOptions } from "./options.js";
export type { DrizzleDbPlugin, LoopZeroPluginApp } from "./types.js";

/**
 * Create a `@getloopscale/loopzero-plugin-db-drizzle` plugin instance.
 *
 * Pass the returned plugin to your `loopzero.config.ts`:
 *
 * ```ts
 * import { drizzleDb } from "@getloopscale/loopzero-plugin-db-drizzle";
 * import { defineConfig } from "loopzero";
 *
 * export default defineConfig({
 *   plugins: [
 *     drizzleDb({
 *       driver: "postgres",
 *       url: process.env.DATABASE_URL,
 *       schemaPath: "./db/schema.ts",
 *       migrationsPath: "./db/migrations",
 *     }),
 *   ],
 * });
 * ```
 *
 * @public
 */
export function drizzleDb(opts: DrizzleDbOptions): DrizzleDbPlugin {
  const resolved = resolveOptions(opts);
  return {
    name: "@getloopscale/loopzero-plugin-db-drizzle",
    kind: "db",
    options: resolved,
    register(app: LoopZeroPluginApp): void {
      // Wire CLI verbs under the canonical `db` namespace. EC-4 conflict
      // guard: if orm already registered a `db` namespace, EXTEND it
      // instead of replacing — preserves orm's existing 6 verbs while
      // adding plugin-specific ones (e.g., `seed`).
      if (app.registerCliCommand) {
        const commands = buildDbCommands(resolved);
        if (app.hasCliCommand?.("db")) {
          // EC-4: orm already registered. Plugin layer extends it.
          // Implementation detail: orm's CLI surface accepts late-registered
          // commands via the same registerCliCommand API; calling with the
          // existing namespace causes the runner to merge entries.
          app.registerCliCommand("db", commands);
        } else {
          app.registerCliCommand("db", commands);
        }
      }
      // Devtools-tab opt-in. Graceful no-op when overlay (G4) absent OR
      // user passed `devtoolsTab: false`.
      if (resolved.devtoolsTab && app.registerDevtoolsTab) {
        app.registerDevtoolsTab(buildDevtoolsTab(resolved));
      }
    },
  };
}
