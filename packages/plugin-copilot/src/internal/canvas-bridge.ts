/**
 * loopzero-plugin-copilot: artifacts through the optional `loopzero-plugin-canvas` peer.
 *
 * @internal
 */

import type { z } from 'zod'

import type { CopilotCanvasConfig } from '../types.js'
import { CopilotConfigError } from '../types.js'

export interface CanvasBridge {
  /** What the model may add to its reply. */
  schema: z.ZodType
  /** The artifact, ready to broadcast. Throws when the canvas would refuse it. */
  check: (artifact: unknown) => Record<string, unknown>
}

/**
 * Load the peer.
 *
 * @throws CopilotConfigError when artifacts are on and the package is not installed.
 */
export async function connectCanvas(
  config: CopilotCanvasConfig | undefined,
): Promise<CanvasBridge | undefined> {
  if (config?.emitArtifacts !== true) return undefined
  const canvas = await loadCanvas()
  return {
    schema: canvas.artifactSchema,
    check: (input) => {
      const result = canvas.validateArtifact(input)
      if (!result.ok) throw result.error
      canvas.enforceArtifactSecurity(result.artifact)
      return result.artifact
    },
  }
}

/**
 * Check that the peer a canvas configuration needs is installed.
 *
 * @throws CopilotConfigError when it is not.
 */
export async function ensureCanvasPeer(
  config: CopilotCanvasConfig | undefined,
): Promise<{ enabled: boolean }> {
  const enabled = config?.emitArtifacts === true
  if (enabled) await loadCanvas()
  return { enabled }
}

function loadCanvas() {
  return import('loopzero-plugin-canvas').catch((cause: unknown) => {
    throw new CopilotConfigError(
      'canvas configuration enabled but `loopzero-plugin-canvas` peer not installed. Run `pnpm add loopzero-plugin-canvas` to enable artifact emission, OR set `canvas.emitArtifacts: false`.',
      { code: 'plugin-canvas_missing', cause },
    )
  })
}
