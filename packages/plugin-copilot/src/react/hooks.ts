/**
 * loopzero-plugin-copilot/react — React hooks (P#11).
 *
 * Per ADR D1 — mirrors CopilotKit's useCopilotChat + useFrontendTool +
 * useMakeCopilotReadable canonical surface. Plus our differentiator:
 * useCopilotPresence (P#9 RoomMember awareness).
 *
 * @public
 */

import * as React from 'react'
import { COPILOT_CONNECTION_PREFIX } from '../agent-room-member.js'
import {
  CopilotContext,
  type CopilotContextValue,
  type CopilotMessage,
  type CopilotPresenceEntry,
} from './copilot-context.js'

function useCopilotContextOrThrow(hook: string): CopilotContextValue {
  const ctx = React.useContext(CopilotContext)
  if (ctx === null) {
    throw new Error(`${hook}: must be called inside <CopilotProvider>`)
  }
  return ctx
}

/**
 * Main hook — returns the full copilot context (messages + presence + sendBroadcast + usage + lastError).
 *
 * @public
 */
export function useCopilot(): CopilotContextValue {
  return useCopilotContextOrThrow('useCopilot')
}

/**
 * Subscribes to presence of OTHER participants in the room (humans + copilots).
 * Filters out the local user via the connectionId you pass.
 *
 * @public
 */
export function useCopilotPresence(
  localConnectionId?: string,
): Record<string, CopilotPresenceEntry> {
  const ctx = useCopilotContextOrThrow('useCopilotPresence')
  return React.useMemo(() => {
    if (localConnectionId === undefined) return ctx.presence
    const out: Record<string, CopilotPresenceEntry> = {}
    for (const [id, p] of Object.entries(ctx.presence)) {
      if (id !== localConnectionId) out[id] = p
    }
    return out
  }, [ctx.presence, localConnectionId])
}

/**
 * Registers knowledge about local app state into the copilot context.
 *
 * v0.1 client-side stores: knowledge is broadcast via `register-knowledge`
 * event; copilot picks up via custom trigger filter on consumer side. Server-
 * supplied context (D40 family hook integration) lands in v0.x when SDK
 * exposes per-room context injection point.
 *
 * @public
 */
export function useCopilotReadable<T>(opts: { description: string; value: T }): void {
  const { sendBroadcast } = useCopilotContextOrThrow('useCopilotReadable')
  React.useEffect(() => {
    sendBroadcast('register-knowledge', {
      description: opts.description,
      value: opts.value,
    })
    return () => {
      sendBroadcast('deregister-knowledge', { description: opts.description })
    }
  }, [sendBroadcast, opts.description, opts.value])
}

/**
 * Registers a tool of this page that the copilot can call.
 *
 * An `execute-tool` trigger with this `toolName`, fired by this user, has the model fill in the
 * arguments and sends them here as a `tool-call` broadcast. `authorize` decides whether `handler`
 * runs, and the outcome goes to the room as `tool-result`, with the same `callId` and either
 * `result` or `error`. The model reads only `description`, so name the arguments there; it chooses
 * their values, so check them in `handler`.
 *
 * @public
 */
export function useCopilotTool<TArgs extends Record<string, unknown>>(opts: {
  name: string
  description: string
  handler: (args: TArgs) => Promise<unknown>
  authorize?: () => boolean | Promise<boolean>
}): void {
  const { copilotId, sendBroadcast, subscribe, userConnectionId } =
    useCopilotContextOrThrow('useCopilotTool')
  const { name, description } = opts
  // The latest callbacks, so a new closure on every render does not register the tool again.
  const latest = React.useRef(opts)
  React.useEffect(() => {
    latest.current = opts
  })
  React.useEffect(() => {
    const stop = subscribe?.((frame) => {
      if (frame.type !== 'broadcast' || frame.event !== 'tool-call') return
      if (frame.connectionId !== `${COPILOT_CONNECTION_PREFIX}${copilotId}`) return
      const { toolName, targetConnectionId, callId, args } = frame.payload
      if (toolName !== name || targetConnectionId !== userConnectionId) return
      void runTool(latest.current, args as TArgs).then((outcome) => {
        sendBroadcast('tool-result', { callId, toolName: name, ...outcome })
      })
    })
    sendBroadcast('register-tool', { name, description })
    return () => {
      stop?.()
      sendBroadcast('deregister-tool', { name })
    }
  }, [copilotId, sendBroadcast, subscribe, userConnectionId, name, description])
}

async function runTool<TArgs>(
  tool: {
    handler: (args: TArgs) => Promise<unknown>
    authorize?: () => boolean | Promise<boolean>
  },
  args: TArgs,
): Promise<{ result: unknown } | { error: string }> {
  try {
    if (tool.authorize !== undefined && !(await tool.authorize()))
      return { error: 'not authorized' }
    return { result: await tool.handler(args) }
  } catch (cause) {
    return { error: cause instanceof Error ? cause.message : String(cause) }
  }
}

/**
 * Returns the messages array directly (convenience).
 *
 * @public
 */
export function useCopilotMessages(): readonly CopilotMessage[] {
  return useCopilotContextOrThrow('useCopilotMessages').messages
}

/**
 * Returns just the typing indicator state.
 *
 * @public
 */
export function useCopilotTyping(): boolean {
  return useCopilotContextOrThrow('useCopilotTyping').isAnyCopilotTyping
}
