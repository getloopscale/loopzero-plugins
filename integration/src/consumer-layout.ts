/**
 * A consumer project built from a package's `dist` and exactly what it declares. The tests that use
 * it say why the layout has to leave the monorepo.
 */

import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url))
const PACKAGES = join(REPO_ROOT, 'packages')

export interface Manifest {
  name: string
  exports?: Record<string, unknown>
  dependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  peerDependenciesMeta?: Record<string, { optional?: boolean }>
}

export function manifests(): { dir: string; pkg: Manifest }[] {
  return readdirSync(PACKAGES)
    .map((dir) => ({ dir, file: join(PACKAGES, dir, 'package.json') }))
    .filter(({ file }) => existsSync(file))
    .map(({ dir, file }) => ({ dir, pkg: JSON.parse(readFileSync(file, 'utf8')) as Manifest }))
    .sort((a, b) => a.dir.localeCompare(b.dir))
}

/** Compare two store directory names by the numeric parts of their version, so 1.15.0 > 1.3.2. */
function byVersion(a: string, b: string): number {
  return a.localeCompare(b, 'en', { numeric: true })
}

/** The newest store directory for a package name, by version rather than by string order. */
export function newestStoreDir(dirs: string[], name: string): string | undefined {
  const prefix = `${name.replace('/', '+')}@`
  return dirs
    .filter((d) => d.startsWith(prefix))
    .sort(byVersion)
    .at(-1)
}

/**
 * Resolve an installed package so the fixture links a real install: the one the declaring package
 * itself resolves (its own `node_modules` link), else the newest version in the pnpm store.
 */
function storePath(name: string, dir: string): string | undefined {
  const own = join(PACKAGES, dir, 'node_modules', ...name.split('/'))
  if (existsSync(own)) return realpathSync(own)
  const store = join(REPO_ROOT, 'node_modules', '.pnpm')
  const found = newestStoreDir(readdirSync(store), name)
  return found === undefined ? undefined : join(store, found, 'node_modules', name)
}

/**
 * A consumer project holding one package plus exactly what it DECLARES.
 *
 * Optional peers are linked too. They are declared, so a consumer who wants the entry that needs
 * one installs it — and leaving them out would make this fail for packages that are correct. `omit`
 * names the ones a test wants absent. The caller removes `root`.
 */
export function consumerFor(
  dir: string,
  pkg: Manifest,
  omit: readonly string[] = [],
): { root: string; unavailable: string[] } {
  const root = mkdtempSync(join(tmpdir(), `isolated-${dir}-`))
  writeFileSync(join(root, 'package.json'), '{"name":"probe","type":"module","private":true}')

  const target = join(root, 'node_modules', ...pkg.name.split('/'))
  mkdirSync(target, { recursive: true })
  for (const entry of ['dist', 'package.json']) {
    const from = join(PACKAGES, dir, entry)
    if (existsSync(from)) cpSync(from, join(target, entry), { recursive: true })
  }

  const unavailable: string[] = []
  const declared = [
    ...Object.keys(pkg.dependencies ?? {}),
    ...Object.keys(pkg.peerDependencies ?? {}),
  ].filter((name) => !omit.includes(name))
  for (const name of declared) {
    const from = storePath(name, dir)
    if (from === undefined) {
      // Reported, never passed over: a peer absent from the store would otherwise look exactly
      // like a peer the entry does not need.
      unavailable.push(name)
      continue
    }
    const to = join(root, 'node_modules', ...name.split('/'))
    mkdirSync(join(to, '..'), { recursive: true })
    if (!existsSync(to)) symlinkSync(from, to)
  }
  return { root, unavailable }
}
