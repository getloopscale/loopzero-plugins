/**
 * Phase 3 / T3.1 — useLoopZeroFormState Context tests per plan p4-plugin-forms v1.1.
 */
import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import {
  LoopZeroFormContext,
  type LoopZeroFormContextValue,
  useLoopZeroFormState,
} from '../../src/context/LoopZeroFormContext.js'

const FAKE_VALUE: LoopZeroFormContextValue = {
  isPending: false,
  isSuccess: true,
  isError: false,
  error: undefined,
  data: { id: 42 },
  reset: () => {
    /* intentionally empty — test fixture: reset behavior is exercised elsewhere */
  },
}

describe('useLoopZeroFormState', () => {
  it('returns the Context value when wrapped in LoopZeroFormContext.Provider', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <LoopZeroFormContext.Provider value={FAKE_VALUE}>{children}</LoopZeroFormContext.Provider>
    )
    const { result } = renderHook(() => useLoopZeroFormState(), { wrapper })
    expect(result.current).toBe(FAKE_VALUE)
    expect(result.current.data).toEqual({ id: 42 })
    expect(result.current.isSuccess).toBe(true)
  })

  it('throws actionable error when used outside <LoopZeroForm>', () => {
    // renderHook captures the error rather than letting it bubble; assert via try/catch
    let caught: unknown = null
    try {
      renderHook(() => useLoopZeroFormState())
    } catch (err) {
      caught = err
    }
    // Either thrown sync (older RTL) or surfaced in result.error (newer RTL).
    // Both paths satisfy "errored out" — we just need actionable message somewhere.
    const message =
      caught instanceof Error
        ? caught.message
        : (() => {
            const { result } = renderHook(() => {
              try {
                return useLoopZeroFormState()
              } catch (e) {
                return (e as Error).message
              }
            })
            return result.current as string
          })()
    expect(message).toMatch(/useLoopZeroFormState/)
    expect(message).toMatch(/<LoopZeroForm/)
  })
})
