import { runInNewContext } from 'node:vm'

import { describe, expect, it } from 'vitest'

import { createAppResponse } from '../src/app-document.js'
import type { AppArtifact } from '../src/app-document.js'

const env = { id: 'a', title: 'A', version: 1, createdAt: '2026-12-31T00:00:00Z' }
const app = (html: string): AppArtifact => ({ ...env, kind: 'app', html })

/** Runs the first script of the page as a browser would, with a page around it. */
async function run(html: string) {
  const said: Record<string, unknown>[] = []
  const listeners: Record<string, ((event: unknown) => void)[]> = {}
  const parent = { postMessage: (message: Record<string, unknown>) => said.push(message) }
  const window: Record<string, unknown> = {}
  const text = await createAppResponse(app(html)).text()
  const script = /<script>(.*?)<\/script>/s.exec(text)?.[1] ?? ''
  runInNewContext(script, {
    parent,
    window,
    addEventListener: (name: string, listener: (event: unknown) => void) =>
      (listeners[name] ??= []).push(listener),
  })
  const emit = (name: string, event: unknown) => listeners[name]?.forEach((one) => one(event))
  return {
    said,
    parent,
    emit,
    app: window.app as { load: () => Promise<unknown>; save: (value: unknown) => Promise<void> },
  }
}

describe('createAppResponse', () => {
  it('serves the app with no origin and no network', () => {
    const policy = createAppResponse(app('<p>Hi</p>')).headers.get('content-security-policy')
    const rules = policy?.split('; ') ?? []
    expect(rules).toContain("default-src 'none'")
    expect(rules).toContain("form-action 'none'")
    expect(rules.find((one) => one.startsWith('sandbox'))).not.toContain('allow-same-origin')
    expect(rules.some((one) => one.startsWith('connect-src'))).toBe(false)
  })

  it('leaves the text of the app as it is, script included', async () => {
    const html = '<button onclick="go()">Go</button>\n<script>function go() {}</script>'
    expect(await createAppResponse(app(html)).text()).toMatch(new RegExp('</button>\\n<script>'))
  })

  it('gives the app back what the page around it kept', async () => {
    const page = await run('')
    const loaded = page.app.load()
    expect(page.said).toMatchObject([{ type: 'load', id: 1 }])
    page.emit('message', {
      source: page.parent,
      data: { channel: 'loopzero-app', id: 1, value: { done: 2 } },
    })
    expect(await loaded).toEqual({ done: 2 })
  })

  it('takes no answer from another window', async () => {
    const page = await run('')
    let answered = false
    void page.app.load().then(() => (answered = true))
    page.emit('message', { source: {}, data: { channel: 'loopzero-app', id: 1, value: 'theirs' } })
    await new Promise((done) => setTimeout(done, 5))
    expect(answered).toBe(false)
  })

  it('tells the page around it when a script fails', async () => {
    const page = await run('')
    page.emit('error', { message: 'x is not defined', lineno: 3 })
    expect(page.said.at(-1)).toMatchObject({ type: 'error', value: 'x is not defined (line 3)' })
  })
})
