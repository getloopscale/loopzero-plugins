import type { CopilotAudio, CopilotFrame } from '../types.js'

/** The audio a broadcast carries, when it carries one. */
export function frameAudio(frame: CopilotFrame): CopilotAudio | undefined {
  if (frame.type !== 'broadcast') return undefined
  const audio = frame.payload?.audio as Partial<CopilotAudio> | null | undefined
  if (typeof audio?.data !== 'string' || typeof audio.mediaType !== 'string') return undefined
  return { data: audio.data, mediaType: audio.mediaType }
}
