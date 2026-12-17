// A token check must not stop at the first configured hash that matches, nor compare with `===`:
// either would let response timing tell an attacker how close a guess is or which slot it hit.

import type * as Crypto from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'

const compare = vi.hoisted(() => ({ calls: 0 }))

vi.mock('node:crypto', async (importOriginal) => {
  const actual = await importOriginal<typeof Crypto>()
  return {
    ...actual,
    timingSafeEqual: (a: NodeJS.ArrayBufferView, b: NodeJS.ArrayBufferView) => {
      compare.calls += 1
      return actual.timingSafeEqual(a, b)
    },
  }
})

const { bearerMatches, createServiceToken, defineAccess } = await import('../src/index.js')

describe('constant-time token comparison', () => {
  it('compares a presented token against every configured hash, even after a match', () => {
    const tokens = [createServiceToken(), createServiceToken(), createServiceToken()]
    const access = defineAccess({
      owners: { github: { ids: [1] } },
      serviceTokens: [
        { name: 'first', hash: tokens[0]!.hash, scopes: ['x'] },
        { name: 'second', hash: tokens[1]!.hash, scopes: ['x'] },
        { name: 'third', hash: tokens[2]!.hash, scopes: ['x'] },
      ],
    })

    compare.calls = 0
    expect(access.serviceSubject(`Bearer ${tokens[0]!.token}`)?.id).toBe('service:first')
    expect(compare.calls).toBe(3)

    compare.calls = 0
    expect(access.serviceSubject(`Bearer ${createServiceToken().token}`)).toBeNull()
    expect(compare.calls).toBe(3)
  })

  it('compares bearer tokens with timingSafeEqual, including ones too short to match', () => {
    compare.calls = 0
    bearerMatches(
      'a-machine-token-of-at-least-thirty-two-chars',
      'a-machine-token-of-at-least-thirty-two-chars',
    )
    bearerMatches('short', 'a-machine-token-of-at-least-thirty-two-chars')
    expect(compare.calls).toBe(2)
  })
})
