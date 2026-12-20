/**
 * Which credential the copilot real-LLM probe runs on. The nightly runs it on the owner's ChatGPT
 * login (`LIVE_MODEL=openai-chatgpt/...` with the login's directory in `LOOPZERO_AUTH_HOME`)
 * because the OpenRouter key's monthly limit ran out; a probe that read only that key skipped green.
 */
import { describe, expect, it } from 'vitest'

import { liveCredential } from './integration/_helpers/live-credential.js'

const LOGIN = {
  E2E_LIVE: '1',
  LIVE_MODEL: 'openai-chatgpt/gpt-5.6-luna',
  LOOPZERO_AUTH_HOME: '/tmp/chatgpt',
}

describe('the copilot probe credential', () => {
  it('test_runs_the_subscription_model_keyless_when_the_login_is_present', () => {
    expect(liveCredential(LOGIN)).toEqual({
      model: 'openai-chatgpt/gpt-5.6-luna',
      apiKey: 'local',
      pinOpenRouter: false,
    })
  })

  it('test_prefers_the_login_over_an_openrouter_key_in_the_same_job', () => {
    const credential = liveCredential({ ...LOGIN, OPENROUTER_API_KEY: 'sk-or-placeholder' })

    expect(credential?.model).toBe('openai-chatgpt/gpt-5.6-luna')
  })

  it('test_falls_back_to_the_openrouter_key_without_a_subscription_model', () => {
    expect(liveCredential({ E2E_LIVE: '1', OPENROUTER_API_KEY: 'sk-or-placeholder' })).toEqual({
      model: 'openai/gpt-4o-mini',
      apiKey: 'sk-or-placeholder',
      pinOpenRouter: true,
    })
  })

  it('test_has_none_when_the_subscription_model_has_no_login', () => {
    expect(
      liveCredential({ E2E_LIVE: '1', LIVE_MODEL: 'openai-chatgpt/gpt-5.6-luna' }),
    ).toBeUndefined()
  })

  it('test_has_none_unless_the_job_opted_into_live_runs', () => {
    expect(liveCredential({ ...LOGIN, E2E_LIVE: '0' })).toBeUndefined()
  })
})
