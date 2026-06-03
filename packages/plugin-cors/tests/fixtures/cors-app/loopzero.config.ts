/**
 * Fixture (T3.1) — minimal LoopZero app demonstrating @getloopscale/loopzero-plugin-cors
 * wired into loopzero.config.ts > plugins[].
 *
 * Cross-repo workspace per ADR D7 (loopzero available via `link:` in plugin
 * devDependencies).
 */
import { defineConfig } from 'loopzero'
import corsPlugin from '../../../src/index.js'

export default defineConfig({
  plugins: [
    corsPlugin({
      origin: ['https://allowed.example.com'],
      credentials: true,
      methods: ['GET', 'POST'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 600,
    }),
  ],
})
