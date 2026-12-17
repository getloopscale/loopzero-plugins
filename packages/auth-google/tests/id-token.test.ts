// One test per security check the provider owns: the ID token (signature, iss, aud, exp, nonce),
// the issuer named by the discovery document, the verified email, and the authorization URL.

import type { IncomingMessage } from 'node:http'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { clearOidcCache } from 'loopzero/server/auth'
import type { OAuthTransaction } from 'loopzero-sdk/server/auth'
import { google, GoogleAuthError, type GoogleProviderOptions } from '../src/index.js'
import { startFakeOidc, type FakeOidc } from './fake-oidc.js'

// `nonce` reaches OAuthTransaction in a later loopzero-sdk; the provider reads it when present.
type TransactionWithNonce = OAuthTransaction & { nonce?: string }

const BASE = 'https://accounts.example-google.test'
const OPTS: GoogleProviderOptions = {
  clientId: 'test-client-id.apps.googleusercontent.com',
  clientSecret: 'GOCSPX-test-secret',
  redirectUri: 'https://myapp.test/api/auth/google/callback',
  oidcBaseUrl: BASE,
}
const NONCE = 'nonce-0123456789abcdefghijklmnopqrstuv'
const TX: TransactionWithNonce = {
  state: 'tx-state-12345',
  pkceVerifier: 'verifier-43-chars-aaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  nonce: NONCE,
  createdAt: Date.now(),
  expiresAt: Date.now() + 600_000,
}
const { nonce: _dropped, ...TX_WITHOUT_NONCE } = TX

function callback(tx: TransactionWithNonce = TX): IncomingMessage {
  return {
    url: `/api/auth/google/callback?code=auth-code&state=${tx.state}`,
    headers: { host: 'myapp.test' },
  } as unknown as IncomingMessage
}

let idp: FakeOidc

beforeEach(async () => {
  clearOidcCache()
  idp = await startFakeOidc({ base: BASE, clientId: OPTS.clientId })
  idp.claims.nonce = NONCE
})

afterEach(() => {
  delete process.env.MOCK_GOOGLE_OIDC_BASE_URL
})

async function rejection(outcome: unknown): Promise<GoogleAuthError> {
  const err = await Promise.resolve(outcome).then(
    () => undefined,
    (e: unknown) => e,
  )
  expect(err).toBeInstanceOf(GoogleAuthError)
  return err as GoogleAuthError
}

describe('google() authorization URL', () => {
  it('carries the transaction nonce, an S256 challenge and prompt=select_account', async () => {
    const url = await google(OPTS).createAuthorizationURL(TX)
    expect(url.searchParams.get('nonce')).toBe(NONCE)
    expect(url.searchParams.get('code_challenge_method')).toBe('S256')
    expect(url.searchParams.get('prompt')).toBe('select_account')
  })

  it('sends the prompt the app configured', async () => {
    const url = await google({ ...OPTS, prompt: 'consent' }).createAuthorizationURL(TX)
    expect(url.searchParams.get('prompt')).toBe('consent')
  })

  it('sends no nonce when the transaction carries none', async () => {
    const url = await google(OPTS).createAuthorizationURL(TX_WITHOUT_NONCE)
    expect(url.searchParams.has('nonce')).toBe(false)
  })
})

describe('google() discovery issuer', () => {
  it('refuses a discovery document naming another issuer before redirecting', async () => {
    idp.discovery.issuer = 'https://evil.example.test'
    const err = await rejection(google(OPTS).createAuthorizationURL(TX))
    expect(err.code).toBe('issuer_mismatch')
  })

  it('refuses a discovery document naming another issuer before exchanging the code', async () => {
    idp.discovery.issuer = 'https://evil.example.test'
    const err = await rejection(google(OPTS).handleCallback(callback(), TX))
    expect(err.code).toBe('issuer_mismatch')
    expect(idp.calls()).not.toContain(`${BASE}/token`)
  })
})

describe('google() ID token', () => {
  it('builds the profile from a valid ID token and never calls userinfo', async () => {
    const result = await google(OPTS).handleCallback(callback(), TX)
    expect(result.profile).toMatchObject({
      sub: '108374928174928374928',
      email: 'owner@example.com',
      email_verified: true,
      name: 'Test Owner',
    })
    expect(idp.calls()).not.toContain(`${BASE}/v1/userinfo`)
  })

  it('refuses a token response without an id_token', async () => {
    idp.idToken = null
    const err = await rejection(google(OPTS).handleCallback(callback(), TX))
    expect(err.code).toBe('missing_id_token')
  })

  it('refuses an ID token signed by a key the JWKS does not publish', async () => {
    idp.signWithForeignKey = true
    const err = await rejection(google(OPTS).handleCallback(callback(), TX))
    expect(err).toMatchObject({ code: 'id_token_invalid', reason: 'signature' })
  })

  it('refuses an ID token whose payload was altered after signing', async () => {
    const signed = await idp.sign(idp.claims)
    const [header, , signature] = signed.split('.')
    const forged = Buffer.from(JSON.stringify({ ...idp.claims, email: 'attacker@example.com' }))
    idp.idToken = `${header}.${forged.toString('base64url')}.${signature}`
    const err = await rejection(google(OPTS).handleCallback(callback(), TX))
    expect(err).toMatchObject({ code: 'id_token_invalid', reason: 'signature' })
  })

  it('refuses an ID token from another issuer', async () => {
    idp.claims.iss = 'https://other-issuer.example.test'
    const err = await rejection(google(OPTS).handleCallback(callback(), TX))
    expect(err).toMatchObject({ code: 'id_token_invalid', reason: 'iss' })
  })

  it('refuses an ID token issued to another client', async () => {
    idp.claims.aud = 'another-client.apps.googleusercontent.com'
    const err = await rejection(google(OPTS).handleCallback(callback(), TX))
    expect(err).toMatchObject({ code: 'id_token_invalid', reason: 'aud' })
  })

  it('refuses an expired ID token', async () => {
    const past = Math.floor(Date.now() / 1000) - 7200
    idp.claims.iat = past
    idp.claims.exp = past + 3600
    const err = await rejection(google(OPTS).handleCallback(callback(), TX))
    expect(err).toMatchObject({ code: 'id_token_invalid', reason: 'exp' })
  })

  it('refuses an ID token whose nonce differs from the transaction nonce', async () => {
    idp.claims.nonce = 'nonce-from-another-transaction-000000000'
    const err = await rejection(google(OPTS).handleCallback(callback(), TX))
    expect(err).toMatchObject({ code: 'id_token_invalid', reason: 'nonce' })
  })

  it('refuses an ID token without a nonce when the transaction has one', async () => {
    delete idp.claims.nonce
    const err = await rejection(google(OPTS).handleCallback(callback(), TX))
    expect(err).toMatchObject({ code: 'id_token_invalid', reason: 'nonce' })
  })

  it('checks every other claim when the transaction carries no nonce', async () => {
    delete idp.claims.nonce
    const ok = await google(OPTS).handleCallback(callback(), TX_WITHOUT_NONCE)
    expect(ok.profile.sub).toBe('108374928174928374928')

    clearOidcCache()
    idp.claims.aud = 'another-client.apps.googleusercontent.com'
    const err = await rejection(google(OPTS).handleCallback(callback(), TX_WITHOUT_NONCE))
    expect(err).toMatchObject({ code: 'id_token_invalid', reason: 'aud' })
  })

  it('accepts the bare accounts.google.com issuer only for Google itself', async () => {
    idp.claims.iss = 'accounts.google.com'
    const err = await rejection(google(OPTS).handleCallback(callback(), TX))
    expect(err).toMatchObject({ code: 'id_token_invalid', reason: 'iss' })

    clearOidcCache()
    const google_ = await startFakeOidc({
      base: 'https://accounts.google.com',
      clientId: OPTS.clientId,
    })
    google_.claims.nonce = NONCE
    google_.claims.iss = 'accounts.google.com'
    const { oidcBaseUrl: _base, ...defaults } = OPTS
    const result = await google(defaults).handleCallback(callback(), TX)
    expect(result.profile.sub).toBe('108374928174928374928')
  })
})

describe('google() verified email', () => {
  it('refuses an unverified email by default', async () => {
    idp.claims.email_verified = false
    const err = await rejection(google(OPTS).handleCallback(callback(), TX))
    expect(err.code).toBe('email_not_verified')
  })

  it('returns an unverified email when requireVerifiedEmail is false', async () => {
    idp.claims.email_verified = false
    const result = await google({ ...OPTS, requireVerifiedEmail: false }).handleCallback(
      callback(),
      TX,
    )
    expect(result.profile.email_verified).toBe(false)
  })
})
