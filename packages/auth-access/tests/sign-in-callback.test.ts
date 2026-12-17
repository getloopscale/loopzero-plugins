// signInCallback ends every OAuth callback on a page: the app on success, the error page with a
// code otherwise, and the transaction cookie cleared either way. Driven through the real
// orchestrator from loopzero-sdk, so the cookie and the state check are the published ones.

import { describe, expect, it } from 'vitest'
import {
  Auth,
  writeTransactionCookie,
  type AuthProvider,
  type OAuthTransaction,
  type SessionManager,
} from 'loopzero-sdk/server/auth'
import { defineAccess, signInCallback, type AccessSession } from '../src/index.js'

const TX_SECRET = 'a-transaction-cookie-secret-of-more-than-32-characters'
const OWNER_ID = 4242

/** The parts of the published SessionManager the Web flow uses; the Node half is never called. */
function sessionManager(): SessionManager<AccessSession> {
  const unused = () => {
    throw new Error('the Web flow does not call the Node session methods')
  }
  return {
    getSession: unused,
    createSession: unused,
    destroySession: unused,
    rotateSession: unused,
    createSessionWeb(headers: Headers, data: AccessSession) {
      headers.append('set-cookie', `session=${data.kind}; HttpOnly; Secure; Path=/`)
      return Promise.resolve()
    },
    getCookieSecret: () => TX_SECRET,
  }
}

/** A provider that hands back a fixed GitHub profile, standing in for the network exchange. */
function provider(profileId: number): AuthProvider<unknown, 'github'> {
  return {
    name: 'github',
    createAuthorizationURL: (tx: OAuthTransaction) =>
      new URL(`https://github.example.test/authorize?state=${tx.state}`),
    handleCallback: () =>
      Promise.resolve({
        providerName: 'github',
        profile: { id: profileId, login: 'someone', name: 'Some One', avatar_url: null },
      }),
  }
}

function setup(profileId = OWNER_ID, errorPath?: string) {
  const access = defineAccess({ owners: { github: { ids: [OWNER_ID] } } })
  const auth = Auth.create<AccessSession>({
    session: sessionManager(),
    providers: [provider(profileId)],
    onSignIn: access.onSignIn,
  })
  return signInCallback({ auth, provider: 'github', errorPath })
}

async function callbackRequest(query: string, tx?: Partial<OAuthTransaction>): Promise<Request> {
  const transaction: OAuthTransaction = {
    state: 'the-state-written-at-sign-in-start-000000',
    pkceVerifier: 'verifier-43-chars-aaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    createdAt: Date.now(),
    expiresAt: Date.now() + 600_000,
    ...tx,
  }
  const headers = new Headers()
  await writeTransactionCookie(headers, transaction, TX_SECRET)
  const cookie = headers.get('set-cookie')!.split(';')[0]!
  return new Request(`https://app.example.test/api/auth/github/callback${query}`, {
    headers: { cookie },
  })
}

const clearsTransactionCookie = (response: Response) =>
  response.headers
    .getSetCookie()
    .some((line) => line.startsWith('__Host-loopzero_oauth_tx=;') && /Max-Age=0/i.test(line))

describe('signInCallback', () => {
  it('sends a wrong state to the error page and clears the transaction cookie', async () => {
    const response = await setup()(await callbackRequest('?code=c&state=forged'))
    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('/login?error=github_state_mismatch')
    expect(clearsTransactionCookie(response)).toBe(true)
    expect(response.headers.get('content-type')).toBeNull()
  })

  it('sends a refused account to the error page without a session cookie', async () => {
    const response = await setup(9999)(
      await callbackRequest('?code=c&state=the-state-written-at-sign-in-start-000000'),
    )
    expect(response.headers.get('location')).toBe('/login?error=github_not_allowed')
    expect(response.headers.getSetCookie().some((line) => line.startsWith('session='))).toBe(false)
    expect(clearsTransactionCookie(response)).toBe(true)
  })

  it('maps a declined consent to its own code on the configured error page', async () => {
    const response = await setup(
      OWNER_ID,
      '/signin',
    )(await callbackRequest('?error=access_denied&state=the-state-written-at-sign-in-start-000000'))
    expect(response.headers.get('location')).toBe('/signin?error=github_user_declined_consent')
  })

  it('redirects the owner to returnTo with a session and without the transaction cookie', async () => {
    const response = await setup()(
      await callbackRequest('?code=c&state=the-state-written-at-sign-in-start-000000', {
        returnTo: '/projects/7',
      }),
    )
    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('/projects/7')
    expect(response.headers.getSetCookie().some((line) => line.startsWith('session=owner'))).toBe(
      true,
    )
    expect(clearsTransactionCookie(response)).toBe(true)
  })

  it('redirects to / when the transaction has no returnTo', async () => {
    const response = await setup()(
      await callbackRequest('?code=c&state=the-state-written-at-sign-in-start-000000'),
    )
    expect(response.headers.get('location')).toBe('/')
  })

  it('refuses an error path that could leave the site', () => {
    const access = defineAccess({ owners: { github: { ids: [OWNER_ID] } } })
    const auth = Auth.create<AccessSession>({
      session: sessionManager(),
      providers: [provider(OWNER_ID)],
      onSignIn: access.onSignIn,
    })
    expect(() => signInCallback({ auth, provider: 'github', errorPath: '//evil.example' })).toThrow(
      expect.objectContaining({ code: 'invalid_error_path' }),
    )
  })
})
