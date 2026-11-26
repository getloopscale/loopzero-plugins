import { defineConfig } from 'tsup'

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'react/index': 'src/react/index.ts',
  },
  format: ['esm'],
  dts: true,
  clean: true,
  sourcemap: true,
  target: 'es2022',
  // tsup 8 strips the `node:` prefix by default (`removeNodeProtocol`), so
  // `node:crypto` would ship as bare `crypto` — which Deno, Bun and
  // Workers-style runtimes do not resolve (#38). The default flips in tsup 9.
  removeNodeProtocol: false,
  external: [
    '@getloopscale/loopzero',
    '@getloopscale/loopzero-sdk',
    '@getloopscale/loopzero-plugin-realtime',
    '@getloopscale/loopzero-plugin-rate-limit',
    '@getloopscale/loopzero-plugin-canvas',
    '@getloopscale/loopzero-plugin-voice',
    '@getloopscale/loopzero-ui',
    'zod',
    'react',
  ],
})
