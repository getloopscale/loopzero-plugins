import { defineConfig, type Options } from 'tsup'

// Two entry points so the server-side plugin and the UI components live in
// separate dist trees and consumers can `import "loopzero-plugin-voice"`
// (server) vs `import "loopzero-plugin-voice/ui"` (browser-only) without
// pulling React into a Node-only deployment.
export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'ui/index': 'src/ui/index.ts',
    'server/index': 'src/server/index.ts',
  },
  format: ['esm'],
  dts: true,
  clean: true,
  sourcemap: true,
  target: 'es2022',
  // emitDecoratorMetadata makes tsup run SWC before esbuild, including for TSX.
  // tsup supplies the logger at runtime but requires it in the SWC options type.
  swc: { jsc: { transform: { react: { runtime: 'automatic' } } } } as Options['swc'],
  // tsup 8 strips the `node:` prefix by default (`removeNodeProtocol`), so
  // `node:crypto` would ship as bare `crypto` — which Deno, Bun and
  // Workers-style runtimes do not resolve (#38). The default flips in tsup 9.
  removeNodeProtocol: false,
  // `emitDecoratorMetadata` makes tsup compile with SWC, which ignores `jsx` from tsconfig.json and
  // would emit `React.createElement` in modules that do not import React.
  swc: { jsc: { transform: { react: { runtime: 'automatic' } } } },
  external: ['react', 'react-dom', 'loopzero-http'],
})
