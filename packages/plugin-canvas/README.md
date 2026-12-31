# `loopzero-plugin-canvas`

Canvas plugin for LoopZero: agent artifact protocol + side panel UI + agent custom tool.

Render 14 artifact kinds (markdown, code, svg, diff, whiteboard-scene, slide-deck, mermaid, html, image, list, table, metric, chart, app) inside an auto-opening side panel. Agents publish via the `publish_artifact` tool; the panel reacts in real time via SSE.

## Installation

```bash
pnpm add loopzero-plugin-canvas loopzero-ui
```

The components use Tailwind CSS 4 classes. Import their source list in the stylesheet that already imports the kit, or parts of them come out with no size and no color:

```css
@import 'loopzero-ui/styles.css';
@import 'loopzero-plugin-canvas/styles.css';
```

### Required peer dependencies

| Package                                                                                                                                         | Version            | Why                                                                                                                                                                              |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `loopzero-ui`                                                                                                                                   | `>=0.3.0 <1.0.0`   | Primitives (`Button`, `CopyButton`, `Tooltip`, `DropdownMenu`, `Alert`, `CodeBlock`), AI surfaces and engines (`DiffViewer`, `loopzero-ui/whiteboard`, `loopzero-ui/slide-deck`) |
| `mdast-util-from-markdown`, `mdast-util-gfm`, `micromark-extension-gfm`, `mdast-util-to-hast`, `hast-util-sanitize`, `hast-util-to-jsx-runtime` | see `package.json` | Needed by the `Markdown` component of `loopzero-ui`, which renders markdown artifacts                                                                                            |
| `roughjs`, `perfect-freehand`                                                                                                                   | see `package.json` | Needed by `loopzero-ui/whiteboard`, which draws whiteboard artifacts                                                                                                             |
| `loopzero-sdk`                                                                                                                                  | `>= 1.0.0`         | Agent tool runtime / schema validation                                                                                                                                           |
| `loopzero`                                                                                                                                      | `>= 0.1.0-alpha.5` | `defineAgentTool`, `defineAgentEndpoint`, route handlers                                                                                                                         |
| `react`                                                                                                                                         | `^18 \|\| ^19`     | UI components                                                                                                                                                                    |

### Optional peer dependencies

- `mermaid >= 11.0.0`: install if you want SVG rendering of `mermaid` artifacts. Without it, the renderer falls back to `<CodeBlock language="mermaid">`. **Important:** add `viteOptimizeDeps: ['mermaid']` to your `loopzero.config.ts` so Vite pre-bundles the dynamic import in dev mode.

## Quick start

### 1. Publish artifacts from an agent tool

<!-- doc-example: partial -->

```ts
// agents/chat.ts — the tool your agent calls to put something on the canvas
import { defineArtifactTool, createSqliteArtifactStore } from 'loopzero-plugin-canvas'
import { createArtifactBus } from 'loopzero-plugin-canvas/server'
import { tool } from 'loopzero/server'

// Module-scope singletons — see "Server-side artifact bus" below
const store = createSqliteArtifactStore({ db: yourSqliteDb })
const bus = createArtifactBus()

export const publishArtifact = (conversationId: string) => {
  const cfg = defineArtifactTool({
    store, // an id already stored gets its next version
    onPublish: async (artifact) => {
      const stored = await store.insert(artifact)
      bus.emit(conversationId, stored)
      return stored
    },
  })
  return tool(cfg.name)
    .describe(cfg.description)
    .input(cfg.inputSchema)
    .execute(async (input) => JSON.stringify(await cfg.handler(input)))
    .build()
}
```

`defineArtifactTool` gives you the validated name, description, schema and handler;
`tool()` is LoopZero's builder that turns them into something an agent can call. The
validation runs before `onPublish`, so a model that invents an artifact shape gets a
tool error it can recover from instead of writing a malformed row.

LoopZero serves the agent itself: an agent under `agentsDir` (default `agents/`) is
discovered and exposed at `/api/agents/<name>`, which is what the panel binds to below.
This package does not mount a route: a plugin cannot register one.

### 2. Mount the panel

```tsx
// app/page.tsx
import { CanvasPanel, useCanvas, type Artifact } from 'loopzero-plugin-canvas/ui'
import { useEffect } from 'react'
import { useAgent } from 'loopzero/client'

export default function Page() {
  const agent = useAgent<{ message: string }>('/api/agents/chat')
  const canvas = useCanvas({ endpoint: '/api/canvas/artifacts' })

  // Artifacts arrive on the SSE stream your app feeds from `bus.subscribe` — see
  // "Server-side artifact bus" below. The panel does not poll and does not read the
  // agent stream; it shows whatever you hand `canvas.show`.
  useEffect(() => {
    const source = new EventSource('/api/canvas/stream')
    source.onmessage = (event) => canvas.show(JSON.parse(event.data) as Artifact)
    return () => source.close()
  }, [canvas])

  return (
    <>
      {/* … your chat UI, driven by agent.thread / agent.send … */}
      {canvas.open && (
        <div className="fixed inset-y-0 right-0 w-[40vw]">
          <CanvasPanel
            open={canvas.open}
            onOpenChange={canvas.setOpen}
            artifact={canvas.current}
            versions={canvas.versions}
            onVersionSelect={(a) => canvas.selectVersion(a.id, a.version)}
          />
        </div>
      )}
    </>
  )
}
```

## Server-side artifact bus

`createArtifactBus()` is a process-local pub/sub between the agent tool handler (which emits when `publish_artifact` is called) and the SSE endpoint (which subscribes to forward `tool_result` events to the browser).

<!-- doc-example: partial -->

```ts
import { createArtifactBus } from 'loopzero-plugin-canvas/server'

const bus = createArtifactBus()
bus.subscribe('conversation-123', (artifact) => {
  /* … */
})
bus.emit('conversation-123', artifact)
```

### Warnings

- **Module-scope singleton.** `createArtifactBus()` creates in-memory state. Call it **once per process** (module top-level). Calling it inside factories or per-request creates isolated buses and emit/subscribe never meet.
- **Process-local.** Bus state lives in this process only. In **multi-instance deployments** (Vercel Functions, multi-pod K8s), subscribers in one pod do **not** see emits from another. A future `createRedisArtifactBus()` adapter will address this. Single-instance apps (Node server, single Docker, dev) work fine.
- **Handler isolation.** A handler that throws does **not** affect other handlers, `emit` wraps each handler call in `try/catch` and logs failures to `console.error`.

## Artifact kinds & security caps

| Kind               | Max bytes | Notes                                                                         |
| ------------------ | --------- | ----------------------------------------------------------------------------- |
| `markdown`         | 1 MB      | Caseiro parser (no GFM tables/strikethrough)                                  |
| `code`             | 1 MB      | Syntax highlight via `CodeBlock` (Shiki). `terminal: true` skips highlighting |
| `svg`              | 256 KB    | Schema + render-time sanitization (strip `<script>`)                          |
| `html`             | 256 KB    | `<iframe sandbox>` with closed enum: `'minimal' \| 'scripts' \| 'forms'`      |
| `mermaid`          | 64 KB     | Optional `mermaid` peer dep for SVG; falls back to `<CodeBlock>` if missing   |
| `diff`             | per hunk  | Renders via `DiffViewer` primitive                                            |
| `whiteboard-scene` | n/a       | Lazy-loads `loopzero-ui/whiteboard`                                           |
| `slide-deck`       | n/a       | Lazy-loads `loopzero-ui/slide-deck`                                           |
| `image`            | 5 MB      | `data:` URL with MIME prefix OR `https://` URL                                |

### Structured data kinds: `list`, `table`, `metric`

For lists, small tables and a single number with a label. Every string is plain text: renderers print it as a text node, never as HTML or markdown, so these kinds need no security pass. Like every artifact they also carry the envelope fields (`id`, `title`, and so on).

| Kind     | Field               | Rule                                                                    |
| -------- | ------------------- | ----------------------------------------------------------------------- |
| `list`   | `items: string[]`   | 1 to 200 items, each at most 500 characters                             |
| `list`   | `ordered?: boolean` | `true` renders an `<ol>`, otherwise a `<ul>`                            |
| `table`  | `columns: string[]` | 1 to 20 headers, each at most 500 characters                            |
| `table`  | `rows: string[][]`  | At most 200 rows, each cell at most 500 characters, one cell per column |
| `metric` | `label`, `value`    | Each at most 500 characters                                             |
| `metric` | `unit?`, `delta?`   | Each at most 32 characters, for example `'%'` and `'+4%'`               |

A table row with more or fewer cells than `columns` is rejected by `validateArtifact` and `isArtifact` with the message `every table row needs one cell per column`.

<!-- doc-example: partial -->

```ts
const artifact = {
  id: 'sales-q3',
  title: 'Sales by region',
  kind: 'table',
  columns: ['Region', 'Revenue'],
  rows: [
    ['EMEA', '1.2M'],
    ['APAC', '0.9M'],
  ],
}
```

### Charts: `chart`

One series. `bar` compares things and takes no negative value. `line` shows one thing over time. `points` holds 1 to 100 `{ label, value }`, and `unit` is optional.

```ts
const artifact = {
  id: 'orders-week',
  title: 'Orders this week',
  kind: 'chart',
  chart: 'line',
  points: [
    { label: 'Mon', value: 12 },
    { label: 'Tue', value: 19 },
  ],
}
```

### Apps: `app`

A page with scripts of its own, up to 256 KB, in one `html` string. Its text is not cleaned. What holds it is the response it is served in: no origin, no network, and `app.load()` and `app.save(value)` to keep data. Return that response from a route of yours, and show the route with `AppFrame`.

<!-- doc-example: partial -->

```tsx
import { createAppResponse } from 'loopzero-plugin-canvas'
import { AppFrame } from 'loopzero-plugin-canvas/ui'

// In the route: the artifact comes from your store
return createAppResponse(artifact)

// On the page
<AppFrame
  src={`/api/apps/${artifact.id}/page?v=${artifact.version}`}
  title={artifact.title}
  load={() => readData(artifact.id)}
  save={(value) => writeData(artifact.id, value)}
  onError={(message) => setProblem(message)}
/>
```

Two limits. The page around the app needs a Content Security Policy whose `frame-src` (or `default-src`) is `'self'`: without it, a script in the app can leave for another site and take along what it read. And no policy that browsers follow stops WebRTC. The app starts without it, which a script written to get around that can undo, so keep out of an app what must never leave.

## License

Apache-2.0, see [LICENSE](./LICENSE).
