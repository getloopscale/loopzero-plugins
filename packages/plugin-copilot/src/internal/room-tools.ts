/**
 * loopzero-plugin-copilot: the browser tools a room registered with `useCopilotTool`.
 *
 * @internal
 */

import type { CopilotFrame, CopilotTrigger } from '../types.js'

const MAX_DESCRIPTION_CHARS = 1000

/**
 * Who registered what. A participant controls these frames, so only names a trigger asks for are
 * kept, and a tool is found only for the connection that registered it.
 */
export class RoomTools {
  private readonly wanted: ReadonlySet<string>
  private readonly byConnection = new Map<string, Map<string, string>>()

  constructor(triggers: readonly CopilotTrigger[]) {
    this.wanted = new Set(
      triggers.flatMap((t) => (t.action === 'execute-tool' ? [t.toolName] : [])),
    )
  }

  observe(frame: CopilotFrame): void {
    if (frame.type === 'left') this.byConnection.delete(frame.connectionId)
    if (frame.type !== 'broadcast') return
    const { name, description } = frame.payload ?? {}
    if (typeof name !== 'string' || !this.wanted.has(name)) return
    if (frame.event === 'deregister-tool') this.byConnection.get(frame.connectionId)?.delete(name)
    if (frame.event !== 'register-tool') return
    const tools = this.byConnection.get(frame.connectionId) ?? new Map<string, string>()
    tools.set(
      name,
      (typeof description === 'string' ? description : '').slice(0, MAX_DESCRIPTION_CHARS),
    )
    this.byConnection.set(frame.connectionId, tools)
  }

  /** The tool's description, or `undefined` when that connection did not register it. */
  find(connectionId: string, name: string): string | undefined {
    return this.byConnection.get(connectionId)?.get(name)
  }
}
