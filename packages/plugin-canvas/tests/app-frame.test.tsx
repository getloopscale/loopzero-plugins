/** @vitest-environment jsdom */
import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { AppFrame } from '../src/ui/app-frame.js'

const nothing = () => Promise.resolve(null)

function show(props: Partial<Parameters<typeof AppFrame>[0]>) {
  render(
    <AppFrame
      src="about:blank"
      title="To-do"
      load={nothing}
      save={() => Promise.resolve()}
      {...props}
    />,
  )
  const inside = screen.getByTestId<HTMLIFrameElement>('app-frame').contentWindow!
  const heard = vi.spyOn(inside, 'postMessage')
  const say = (data: object, source: Window = inside) =>
    window.dispatchEvent(
      new MessageEvent('message', { source, data: { channel: 'loopzero-app', ...data } }),
    )
  return { heard, say }
}

describe('AppFrame', () => {
  it('answers the app with what was kept for it', async () => {
    const { heard, say } = show({ load: () => Promise.resolve({ items: ['milk'] }) })
    say({ type: 'load', id: 1 })
    await waitFor(() =>
      expect(heard).toHaveBeenCalledWith(
        { channel: 'loopzero-app', id: 1, value: { items: ['milk'] } },
        '*',
      ),
    )
  })

  it('keeps what the app saves, and tells the app when that failed', async () => {
    const save = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('Full.'))
    const { heard, say } = show({ save })
    say({ type: 'save', id: 1, value: 5 })
    await waitFor(() => expect(save).toHaveBeenCalledWith(5))
    say({ type: 'save', id: 2, value: 6 })
    await waitFor(() =>
      expect(heard).toHaveBeenCalledWith({ channel: 'loopzero-app', id: 2, error: 'Full.' }, '*'),
    )
  })

  it('hears only its own app', () => {
    const save = vi.fn()
    const onError = vi.fn()
    const { say } = show({ save, onError })
    say({ type: 'save', id: 1, value: 'theirs' }, window)
    say({ type: 'error', value: 'theirs' }, window)
    expect(save).not.toHaveBeenCalled()
    expect(onError).not.toHaveBeenCalled()
    say({ type: 'error', value: 'mine' })
    expect(onError).toHaveBeenCalledWith('mine')
  })
})
