import { lazy, Suspense } from 'react'

import type { ArtifactRendererProps } from './types.js'

/**
 * WhiteboardArtifact — wraps the `<Whiteboard>` primitive from the
 * `loopzero-ui/whiteboard` subpath (RFC 0001). The subpath isolates
 * roughjs + perfect-freehand, so the engine is loaded only when a
 * scene is rendered. Both are peers of this package: a bundler has to
 * resolve them to build the panel.
 *
 * If the consumer hasn't installed `loopzero-ui`, the lazy import
 * surfaces a fallback message; the schema layer guarantees `scene` is
 * a non-null JSON object even when the underlying renderer rejects it
 * (the `<Whiteboard>` primitive runs its own validate pass).
 */
type WhiteboardComponent = React.ComponentType<{
  data: unknown
  className?: string
  'aria-label'?: string
}>
const Whiteboard = lazy(async () => {
  // A literal, so the consumer's bundler resolves it.
  const mod = (await import('loopzero-ui/whiteboard')) as unknown as {
    Whiteboard: WhiteboardComponent
  }
  return { default: mod.Whiteboard }
})

/**
 * Default renderer for whiteboard-scene artifacts, wrapping the `<Whiteboard>` primitive.
 *
 * The scene is agent-produced data, so it is rendered read-only: this shows a scene, it is not an
 * editing surface.
 */
export function WhiteboardArtifact({ artifact }: ArtifactRendererProps<'whiteboard-scene'>) {
  return (
    <div data-testid="whiteboard-artifact" className="grid h-full min-h-[300px] p-3">
      <Suspense
        fallback={
          <div className="grid h-full place-items-center text-sm text-muted-foreground">
            Loading whiteboard engine…
          </div>
        }
      >
        <Whiteboard
          data={artifact.scene}
          className="h-full w-full rounded-md border"
          aria-label={artifact.title}
        />
      </Suspense>
    </div>
  )
}
