// `allowSignup` decides whether GitHub offers account creation on the consent screen. An app that
// admits only a fixed list of people has no use for a visitor creating a GitHub account mid-flow.

import { describe, expect, it } from 'vitest'
import type { OAuthTransaction } from 'loopzero-sdk/server/auth'
import { github } from '../src/index.js'

const OPTS = {
  clientId: 'Iv1.test_github_client',
  clientSecret: 'ghsec_test_secret',
  redirectUri: 'https://myapp.test/api/auth/github/callback',
}

const TX: OAuthTransaction = {
  state: 'tx-state-abc',
  createdAt: Date.now(),
  expiresAt: Date.now() + 600_000,
}

describe('github() allowSignup', () => {
  it('sends allow_signup=false when allowSignup is false', async () => {
    const url = await github({ ...OPTS, allowSignup: false }).createAuthorizationURL(TX)
    expect(url.searchParams.get('allow_signup')).toBe('false')
  })

  it('leaves allow_signup out when allowSignup is true, which is GitHub default', async () => {
    const url = await github({ ...OPTS, allowSignup: true }).createAuthorizationURL(TX)
    expect(url.searchParams.has('allow_signup')).toBe(false)
  })

  it('leaves allow_signup out when allowSignup is not given', async () => {
    const url = await github(OPTS).createAuthorizationURL(TX)
    expect(url.searchParams.has('allow_signup')).toBe(false)
  })
})
