/**
 * Server-side entrypoint of `@getloopscale/loopzero-plugin-canvas`.
 *
 * Import via:
 *
 *     import { createArtifactBus } from '@getloopscale/loopzero-plugin-canvas/server'
 *
 * Re-exports only server-safe modules — never pulls React UI.
 */

export { createArtifactBus, type ArtifactBus, type ArtifactBusHandler } from './artifact-bus.js'

export { ArtifactsControllerBase } from './artifacts-controller.js'
