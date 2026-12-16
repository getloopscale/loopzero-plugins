/**
 * loopzero-plugin-copilot: speech in and out through the optional `loopzero-plugin-voice` peer.
 *
 * @internal
 */

import type { CopilotAudio, CopilotVoiceConfig } from '../types.js'
import { CopilotConfigError } from '../types.js'

/** The half of voice a copilot turned on; the other is absent. */
export interface VoiceBridge {
  transcribe?: (audio: CopilotAudio) => Promise<string>
  speak?: (text: string) => Promise<CopilotAudio>
}

/**
 * Load the peer and check its configuration, so a missing package or key fails when the copilot
 * activates and not on the first question.
 *
 * @throws CopilotConfigError when voice is on and the package is not installed.
 */
export async function connectVoice(config: CopilotVoiceConfig | undefined): Promise<VoiceBridge> {
  const hears = config?.transcribeWith !== undefined
  const speaks = config?.speakWith !== undefined
  if (!hears && !speaks) return {}
  const voice = await loadVoice()
  // The peer wants a key for both halves; the one that is off gets a key nothing sends.
  const off = { apiKey: 'unused' }
  const { stt, tts } = voice.resolveVoiceConfig({
    stt: hears ? config?.stt : off,
    tts: speaks ? config?.tts : off,
  } as Parameters<typeof voice.resolveVoiceConfig>[0])
  return {
    ...(hears && {
      transcribe: ({ data, mediaType }: CopilotAudio) =>
        voice.transcribe({ data: Buffer.from(data, 'base64'), mediaType }, stt),
    }),
    ...(speaks && {
      speak: async (text: string) => {
        const { data, mediaType } = await voice.synthesize(text, tts)
        return { data: Buffer.from(data).toString('base64'), mediaType }
      },
    }),
  }
}

/**
 * Check that the peer a voice configuration needs is installed.
 *
 * @throws CopilotConfigError when it is not.
 */
export async function ensureVoicePeer(
  config: CopilotVoiceConfig | undefined,
): Promise<{ enabled: boolean }> {
  const enabled = config?.transcribeWith !== undefined || config?.speakWith !== undefined
  if (enabled) await loadVoice()
  return { enabled }
}

function loadVoice() {
  return import('loopzero-plugin-voice').catch((cause: unknown) => {
    throw new CopilotConfigError(
      'voice configuration provided but `loopzero-plugin-voice` peer not installed. Run `pnpm add loopzero-plugin-voice` to enable STT/TTS, OR remove the `voice` key from defineCopilot.',
      { code: 'plugin-voice_missing', cause },
    )
  })
}
