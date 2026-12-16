/**
 * Every published entry loads from a layout that does NOT resolve peers from this monorepo.
 *
 * `packaged.test.ts` imports each entry by absolute path into `packages/<name>/`, so every peer
 * resolves from the monorepo's own `node_modules`. Its comment claimed the assertion exercises
 * "bundled output, externals, and every peer the entry pulls at load time" — it exercises the first
 * two and **cannot** exercise the third, because in that layout no peer is ever missing.
 *
 * That is not an abstract gap. B-016 was a missing-peer defect that survived in a PUBLISHED package
 * while a gate whose stated purpose is "if somebody installs this, does it load at all?" reported it
 * green.
 *
 * So this file stages the layout that can see it: the built `dist` COPIED into a fixture whose
 * `node_modules` holds exactly the package's DECLARED peers and dependencies, and nothing else. An
 * entry importing something it never declared cannot resolve it here, which is the whole point.
 *
 * The copy is load-bearing, and the trap it avoids was measured: a first probe SYMLINKED the package
 * and passed, because Node resolves a symlink to its real path and resolution then walked up into
 * the monorepo — measuring the monorepo while believing it measured a consumer. The peers are still
 * symlinked, which is safe for them: they are real installs whose own dependencies resolving from
 * the store is correct.
 *
 * Credential-free by construction — `*.offline.test.ts`, so it runs on every pull request.
 */

import { readFileSync, rmSync } from 'node:fs'
import { join, normalize } from 'node:path'
import { pathToFileURL } from 'node:url'

import { afterEach, describe, expect, it } from 'vitest'

import {
  consumerFor,
  manifests,
  newestStoreDir,
  REPO_ROOT,
  type Manifest,
} from '../../src/consumer-layout.js'

const created: string[] = []
afterEach(() => {
  while (created.length > 0) rmSync(created.pop()!, { recursive: true, force: true })
})

/** The runtime targets of a manifest's `exports`, as a consumer would import them. */
function loadableEntries(pkg: Manifest): { subpath: string; runtime: string }[] {
  const out: { subpath: string; runtime: string }[] = []
  for (const [subpath, target] of Object.entries(pkg.exports ?? {})) {
    if (subpath.endsWith('package.json')) continue
    const runtime =
      typeof target === 'string'
        ? target
        : ((target as { import?: string } | null)?.import ?? undefined)
    if (runtime !== undefined) out.push({ subpath, runtime })
  }
  return out
}

describe('a published entry loads without the monorepo underneath it', () => {
  const all = manifests()

  it('finds packages at all, so the assertions below cannot pass vacuously', () => {
    expect(all.length).toBeGreaterThan(5)
  })

  for (const { dir, pkg } of all) {
    const entries = loadableEntries(pkg)
    if (entries.length === 0) continue

    describe(pkg.name, () => {
      for (const { subpath, runtime } of entries) {
        it(`loads ${subpath} with only its declared dependencies`, async () => {
          const { root, unavailable } = consumerFor(dir, pkg)
          created.push(root)
          const entry = pathToFileURL(
            join(root, 'node_modules', ...pkg.name.split('/'), normalize(runtime)),
          ).href

          let error: { code?: string; message?: string } | undefined
          let keys: string[] = []
          try {
            keys = Object.keys((await import(entry)) as Record<string, unknown>)
          } catch (err) {
            error = err as { code?: string; message?: string }
          }

          expect(
            error,
            `${pkg.name}${subpath.slice(1)} did not load from a consumer layout` +
              (unavailable.length > 0
                ? ` (declared but absent from the store, so not linked: ${unavailable.join(', ')})`
                : '') +
              `: ${error?.code ?? ''} ${error?.message ?? ''}`,
          ).toBeUndefined()
          expect(
            keys.length,
            `${pkg.name}${subpath.slice(1)} exports nothing at runtime`,
          ).toBeGreaterThan(0)
        }, 60_000)
      }
    })
  }
})

describe('store resolution', () => {
  it('picks the highest version, not the last string', () => {
    const dirs = ['loopzero-ui@1.3.2_x', 'loopzero-ui@1.15.0_y', 'loopzero-uix@9.0.0']
    expect(newestStoreDir(dirs, 'loopzero-ui')).toBe('loopzero-ui@1.15.0_y')
  })
})

describe('one loopzero-ui in the workspace', () => {
  it('resolves a single loopzero-ui version in the lockfile', () => {
    const lock = readFileSync(join(REPO_ROOT, 'pnpm-lock.yaml'), 'utf8')
    // pnpm quotes a lockfile key only when it starts with `@`, so the unscoped name is a bare key.
    const versions = new Set(
      [...lock.matchAll(/^ {2}'?loopzero-ui@(\d+\.\d+\.\d+)[(':]/gm)].map((m) => m[1]),
    )
    // Two copies make the consumer layout link whichever sorts first, so an entry that needs the
    // newer one (plugin-canvas/ui importing `Markdown`) fails to load.
    expect([...versions]).toHaveLength(1)
  })
})
