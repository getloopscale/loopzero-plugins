/**
 * loopzero-plugin-db-drizzle — devtools-tab descriptor.
 *
 * A tab that frames drizzle-kit studio. Nothing here registers it: LoopZero has
 * no devtools-tab hook a plugin can call (#43), so the consumer mounts it in an
 * overlay of their own.
 */

import type { ResolvedDrizzleDbOptions } from './options.js'

/** A tab descriptor for the consumer's own devtools overlay. */
export interface DrizzleDevtoolsTab {
  readonly id: 'db-studio'
  readonly label: 'Database'
  /** Drizzle Studio's page, told where `drizzle-kit studio` listens. */
  readonly studioUrl: string
  /**
   * Mount the tab content into a host container. Builds an IFRAME pointing
   * at `studioUrl`. The overlay decides when to call this (e.g., when the
   * tab becomes visible).
   */
  mount: (container: HTMLElement) => void
}

/**
 * `drizzle-kit studio` serves only the API on its port; the page is hosted by Drizzle and reads the
 * API's address from the query, the way drizzle-kit prints it.
 */
function studioPageUrl({ studioHost, studioPort }: ResolvedDrizzleDbOptions): string {
  const url = new URL('https://local.drizzle.studio/')
  url.searchParams.set('host', studioHost)
  url.searchParams.set('port', String(studioPort))
  return url.href
}

/**
 * Build the devtools-tab descriptor from resolved plugin options.
 * Returns a fresh descriptor each call so each consumer site gets an
 * independent mount() closure.
 */
export function buildDevtoolsTab(opts: ResolvedDrizzleDbOptions): DrizzleDevtoolsTab {
  const studioUrl = studioPageUrl(opts)
  return {
    id: 'db-studio',
    label: 'Database',
    studioUrl,
    mount(container: HTMLElement): void {
      const iframe = container.ownerDocument.createElement('iframe')
      iframe.src = studioUrl
      // Studio reads localStorage, which a sandbox denies without `allow-same-origin`. Pairing it
      // with `allow-scripts` lets a frame undo its sandbox only when it shares the host's origin,
      // and this one is always https://local.drizzle.studio.
      iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin')
      // Chrome asks the user before a public page reaches localhost, and refuses a frame that the
      // host did not delegate this to.
      iframe.setAttribute('allow', 'local-network-access')
      iframe.style.border = '0'
      iframe.style.width = '100%'
      iframe.style.height = '100%'
      iframe.title = 'Drizzle Studio'
      container.replaceChildren(iframe)
    },
  }
}
