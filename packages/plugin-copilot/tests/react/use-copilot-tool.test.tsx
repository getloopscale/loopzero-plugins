// @vitest-environment jsdom
import { act, render, waitFor } from '@testing-library/react'
import { createMemoryRealtimeProvider } from 'loopzero-plugin-realtime'
import { expect, it, vi } from 'vitest'

import { CopilotProvider } from '../../src/react/copilot-provider.js'
import { useCopilotTool } from '../../src/react/hooks.js'

type Handler = (args: Record<string, unknown>) => Promise<unknown>

function Tool(props: { handler: Handler; authorize?: () => boolean }) {
  useCopilotTool({ name: 'lookupOrder', description: 'By id', ...props })
  return null
}

async function mount(handler: Handler, authorize?: () => boolean) {
  const provider = createMemoryRealtimeProvider()
  await provider.joinRoom('shop', { connectionId: 'ana' }, {})
  const sent: [string, Record<string, unknown>][] = []
  provider.subscribeRoom('shop', (frame) => {
    if (frame.type === 'broadcast' && frame.connectionId === 'ana') {
      sent.push([frame.event, frame.payload])
    }
  })
  const page = () => (
    <CopilotProvider roomId="shop" copilotId="bot" provider={provider} userConnectionId="ana">
      <Tool handler={handler} {...(authorize && { authorize })} />
    </CopilotProvider>
  )
  const view = render(page())
  const call = (from: string, targetConnectionId: string) =>
    act(() =>
      provider.broadcast('shop', from, 'tool-call', {
        callId: 'c1',
        toolName: 'lookupOrder',
        args: { id: 42 },
        targetConnectionId,
      }),
    )
  const results = () => sent.filter(([event]) => event === 'tool-result').map(([, p]) => p)
  return { call, page, results, sent, view }
}

it('runs the tool for a call from the copilot and returns the result', async () => {
  const handler = vi.fn<Handler>(() => Promise.resolve('shipped'))
  const { call, results } = await mount(handler)

  await call('copilot:bot', 'ana')

  await waitFor(() => {
    expect(results()).toEqual([{ callId: 'c1', toolName: 'lookupOrder', result: 'shipped' }])
  })
  expect(handler).toHaveBeenCalledWith({ id: 42 })
})

it('ignores a call another participant made up, or one for somebody else', async () => {
  const handler = vi.fn<Handler>(() => Promise.resolve('shipped'))
  const { call, results } = await mount(handler)

  await call('eve', 'ana')
  await call('copilot:bot', 'eve')

  expect(handler).not.toHaveBeenCalled()
  expect(results()).toEqual([])
})

it.each([
  ['not authorized', () => Promise.resolve('x'), () => false],
  ['no such order', () => Promise.reject(new Error('no such order')), undefined],
] as const)('answers "%s" as an error', async (error, handler, authorize) => {
  const { call, results } = await mount(handler, authorize)

  await call('copilot:bot', 'ana')

  await waitFor(() => {
    expect(results()).toEqual([{ callId: 'c1', toolName: 'lookupOrder', error }])
  })
})

it('registers once across renders and deregisters on unmount', async () => {
  const { page, sent, view } = await mount(() => Promise.resolve('x'))

  view.rerender(page())
  view.unmount()

  expect(sent.map(([event]) => event)).toEqual(['register-tool', 'deregister-tool'])
})
