/**
 * What a consumer's bundler makes of the published files.
 *
 * Package tests run against `src`, where the test runner compiles JSX and resolves every import
 * itself, so a broken `dist` passes them.
 */

import { existsSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { build } from 'esbuild'
import { afterEach, describe, expect, it } from 'vitest'

import { consumerFor, manifests } from '../../src/consumer-layout.js'

const roots: string[] = []
afterEach(() => {
  while (roots.length > 0) rmSync(roots.pop()!, { recursive: true, force: true })
})

/** A project with the package, its declared peers, React and `page.js` holding `code`. */
function consumerPage(dir: string, code: string, omit: string[] = []): string {
  const entry = manifests().find((m) => m.dir === dir)
  if (entry === undefined) throw new Error(`no package in packages/${dir}`)
  const { root } = consumerFor(dir, entry.pkg, omit)
  roots.push(root)
  const { resolve } = createRequire(import.meta.url)
  for (const name of ['react', 'react-dom']) {
    const link = join(root, 'node_modules', name)
    if (!existsSync(link)) symlinkSync(dirname(resolve(`${name}/package.json`)), link)
  }
  const page = join(root, 'page.js')
  writeFileSync(page, code)
  return page
}

/** The files a browser or neutral bundle of `page` is made of. */
async function bundledFiles(page: string, platform: 'browser' | 'neutral'): Promise<string[]> {
  const { metafile } = await build({
    absWorkingDir: dirname(page),
    entryPoints: [page],
    bundle: true,
    write: false,
    outdir: 'out',
    format: 'esm',
    metafile: true,
    logLevel: 'silent',
    platform,
  })
  return Object.keys(metafile.inputs)
}

describe('a component renders with no global React', () => {
  it.each([
    [
      'plugin-voice',
      'VoiceAlert',
      "{ kind: 'auth', title: 'Allow the microphone' }",
      'role="alert"',
    ],
    [
      'plugin-canvas',
      'OpenInCanvasButton',
      "{ messageId: 'm', messageContent: '```mermaid\\ngraph LR; A-->B\\n```', onPublish() {} }",
      '<button',
    ],
  ])(
    '%s: %s',
    async (dir, component, props, html) => {
      const file = consumerPage(
        dir,
        `import { createElement } from 'react'
       import { renderToStaticMarkup } from 'react-dom/server'
       import { ${component} } from 'loopzero-${dir}/ui'
       export const html = renderToStaticMarkup(createElement(${component}, ${props}))`,
      )

      const page = (await import(pathToFileURL(file).href)) as { html: string }

      expect(page.html).toContain(html)
    },
    60_000,
  )
})

describe('a browser bundle of the canvas panel', () => {
  it('builds without mermaid and holds the slide and whiteboard engines', async () => {
    const page = consumerPage(
      'plugin-canvas',
      "export { CanvasPanel } from 'loopzero-plugin-canvas/ui'",
      ['mermaid'],
    )

    const inputs = await bundledFiles(page, 'browser')
    expect(inputs.some((file) => file.includes('loopzero-ui/dist/slide-deck'))).toBe(true)
    expect(inputs.some((file) => file.includes('loopzero-ui/dist/whiteboard'))).toBe(true)
    expect(inputs.some((file) => file.includes('node_modules/mermaid/'))).toBe(false)
  }, 60_000)
})

describe('a bundle for a runtime without Node built-ins', () => {
  it('holds a custom realtime provider', async () => {
    const page = consumerPage(
      'plugin-realtime',
      "export { defineRealtimeProvider } from 'loopzero-plugin-realtime'",
    )

    expect((await bundledFiles(page, 'neutral')).length).toBeGreaterThan(1)
  }, 60_000)
})
