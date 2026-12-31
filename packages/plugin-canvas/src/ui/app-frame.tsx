import { useEffect, useRef } from 'react'

import { APP_CHANNEL } from '../app-document.js'

export interface AppFrameProps {
  /** The route that returns `createAppResponse(artifact)`. */
  src: string
  title: string
  /** What the app saved before, for its `app.load()`. `null` when it saved nothing. */
  load: () => Promise<unknown>
  /** Keep what the app gives to `app.save(value)`. Any value JSON can hold. */
  save: (value: unknown) => Promise<void>
  /** Told when a script of the app fails. */
  onError?: (message: string) => void
  className?: string
}

interface Asked {
  channel: unknown
  type: unknown
  id: unknown
  value: unknown
}

const isAsked = (data: unknown): data is Asked =>
  typeof data === 'object' && data !== null && 'channel' in data && data.channel === APP_CHANNEL

const wordsOf = (cause: unknown): string => (cause instanceof Error ? cause.message : String(cause))

/** Runs an app apart from the page: it reaches only what `load` and `save` give it. */
export function AppFrame({ src, title, load, save, onError, className }: AppFrameProps) {
  const frame = useRef<HTMLIFrameElement>(null)
  const handlers = useRef({ load, save, onError })
  handlers.current = { load, save, onError }

  useEffect(() => {
    async function answer({ type, id, value }: Asked): Promise<void> {
      const reply = (said: object) =>
        // The app has no origin to name.
        frame.current?.contentWindow?.postMessage({ channel: APP_CHANNEL, id, ...said }, '*')
      try {
        if (type === 'load') reply({ value: await handlers.current.load() })
        else if (type === 'save') {
          await handlers.current.save(value)
          reply({})
        }
      } catch (cause) {
        reply({ error: wordsOf(cause) })
      }
    }
    const listen = ({ source, data }: MessageEvent<unknown>) => {
      if (source === null || source !== frame.current?.contentWindow || !isAsked(data)) return
      if (data.type === 'error') handlers.current.onError?.(String(data.value))
      else void answer(data)
    }
    window.addEventListener('message', listen)
    return () => window.removeEventListener('message', listen)
  }, [])

  return (
    <iframe
      ref={frame}
      // Another page starts another app, whose messages must not be taken for those of this one.
      key={src}
      data-testid="app-frame"
      src={src}
      title={title}
      sandbox="allow-scripts allow-forms allow-modals"
      referrerPolicy="no-referrer"
      className={className ?? 'h-full w-full border-0 bg-white'}
    />
  )
}
