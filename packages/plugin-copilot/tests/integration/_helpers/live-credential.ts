/**
 * The one place the copilot real-LLM probe decides which credential it runs on.
 *
 * A job selects the owner's ChatGPT login with `LIVE_MODEL=openai-chatgpt/<model>` and points
 * `LOOPZERO_AUTH_HOME` at the directory holding the login's `auth.json`; the SDK then takes the
 * keyless placeholder as its key. That choice wins over any OpenRouter key the job also holds, so
 * one `LIVE_MODEL` is one model. Without it the probe runs on `OPENROUTER_API_KEY`, pinned to the
 * OpenRouter route. Both need `E2E_LIVE`, so `pnpm test` never reaches a real model.
 */

type Env = Record<string, string | undefined>

export interface LiveCredential {
  /** The model id the copilot agent is given. */
  readonly model: string
  /** The key the SDK is given: the keyless placeholder on the login, the OpenRouter key otherwise. */
  readonly apiKey: string
  /** True when the call must be routed to OpenRouter, which takes the model id without a prefix. */
  readonly pinOpenRouter: boolean
}

const SUBSCRIPTION_PREFIX = 'openai-chatgpt/'
const KEYLESS_API_KEY = 'local'
const OPENROUTER_MODEL = 'openai/gpt-4o-mini'

const present = (value: string | undefined): string => value?.trim() ?? ''

/** The credential this job holds for the probe, or undefined when it holds none. */
export function liveCredential(env: Env = process.env): LiveCredential | undefined {
  const optedIn = env.E2E_LIVE !== undefined && env.E2E_LIVE !== '0'
  if (!optedIn) return undefined
  const model = present(env.LIVE_MODEL)
  if (model.startsWith(SUBSCRIPTION_PREFIX)) {
    if (present(env.LOOPZERO_AUTH_HOME) === '') return undefined
    return { model, apiKey: KEYLESS_API_KEY, pinOpenRouter: false }
  }
  const key = present(env.OPENROUTER_API_KEY)
  if (key === '') return undefined
  return { model: OPENROUTER_MODEL, apiKey: key, pinOpenRouter: true }
}
