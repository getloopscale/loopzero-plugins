import { CodeBlock } from 'loopzero-ui'

import type { ArtifactRendererProps } from './types.js'

/**
 * AppArtifact: the source of an app. Running it takes a route of the host, so a host that has one
 * gives `ArtifactRenderer` its own renderer for this kind, with `AppFrame`.
 */
export function AppArtifact({ artifact }: ArtifactRendererProps<'app'>) {
  return (
    <div data-testid="app-artifact" className="p-3">
      <CodeBlock language="html" code={artifact.html} />
    </div>
  )
}
