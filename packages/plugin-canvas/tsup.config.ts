import { copyFile } from 'node:fs/promises'

import { defineConfig } from 'tsup'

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
  // tsup 8 strips the `node:` prefix by default (`removeNodeProtocol`), so
  // `node:crypto` would ship as bare `crypto` — which Deno, Bun and
  // Workers-style runtimes do not resolve (#38). The default flips in tsup 9.
  removeNodeProtocol: false,
  // `emitDecoratorMetadata` makes tsup compile with SWC, which ignores `jsx` from tsconfig.json and
  // would emit `React.createElement` in modules that do not import React.
  swc: { jsc: { transform: { react: { runtime: 'automatic' } } } },
  onSuccess: () => copyFile('src/styles.css', 'dist/styles.css'),
  external: ['react', 'react-dom', 'loopzero-ui', 'loopzero-sdk', 'mermaid', 'loopzero'],
})
