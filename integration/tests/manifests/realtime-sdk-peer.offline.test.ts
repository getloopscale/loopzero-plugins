/** The realtime sdk peer floor must not sit below the sdk version the package builds against. */

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const pkg = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../../../packages/plugin-realtime/package.json', import.meta.url)),
    'utf8',
  ),
) as { devDependencies: Record<string, string>; peerDependencies: Record<string, string> }

describe('plugin-realtime sdk peer', () => {
  it('floors the peer at the version it builds against', () => {
    const builtAgainst = pkg.devDependencies['loopzero-sdk']
    const floor = /^>=(\S+)/.exec(pkg.peerDependencies['loopzero-sdk'] ?? '')?.[1]

    expect(builtAgainst, 'the devDependency must be an exact version').toMatch(/^\d+\.\d+\.\d+$/)
    expect(floor).toBe(builtAgainst)
  })
})
