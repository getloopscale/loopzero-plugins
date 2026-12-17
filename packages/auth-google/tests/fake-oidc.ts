// A fake OIDC provider that answers discovery, JWKS and the token endpoint, so the provider under
// test runs its whole flow against real RS256 signatures made with keys generated per test run.

import {
  exportJWK,
  generateKeyPair,
  type GenerateKeyPairResult,
  SignJWT,
  type CryptoKey,
  type JWK,
  type JWTPayload,
} from 'jose'
import { vi, type Mock } from 'vitest'

type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>

export interface FakeOidcOptions {
  /** Base URL the provider is configured with; discovery answers under it. */
  base: string
  clientId: string
}

export interface FakeOidc {
  readonly base: string
  /** Discovery document served; edit it to poison or break discovery. */
  discovery: Record<string, unknown>
  /** Claims of the next ID token, merged over sensible defaults. */
  claims: JWTPayload & Record<string, unknown>
  /** Set to `null` to answer the token call without an `id_token`. */
  idToken: string | null | undefined
  /** Signs with a key the JWKS does not publish when true. */
  signWithForeignKey: boolean
  /** When set, the JWKS call rejects with it (a timeout, a network error). */
  jwksError: Error | undefined
  /** The stubbed global fetch, for asserting which endpoints were called. */
  readonly fetch: Mock<FetchLike>
  /** URLs fetched, in order. */
  calls(): string[]
  /** Signs `claims` the way the token endpoint would. */
  sign(claims: JWTPayload & Record<string, unknown>): Promise<string>
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

// RSA key generation costs tens of milliseconds and far more on a loaded machine, so the two key
// pairs are made once per test file and shared. Each test still gets its own discovery, claims
// and fetch stub.
let keyPairs: Promise<[GenerateKeyPairResult, GenerateKeyPairResult]> | undefined

export async function startFakeOidc(opts: FakeOidcOptions): Promise<FakeOidc> {
  keyPairs ??= Promise.all([
    generateKeyPair('RS256', { extractable: true }),
    generateKeyPair('RS256', { extractable: true }),
  ])
  const [trusted, foreign] = await keyPairs
  const publicJwk: JWK = { ...(await exportJWK(trusted.publicKey)), kid: 'trusted', alg: 'RS256' }

  const now = Math.floor(Date.now() / 1000)
  const state: FakeOidc = {
    base: opts.base,
    discovery: {
      issuer: opts.base,
      authorization_endpoint: `${opts.base}/o/oauth2/v2/auth`,
      token_endpoint: `${opts.base}/token`,
      userinfo_endpoint: `${opts.base}/v1/userinfo`,
      jwks_uri: `${opts.base}/jwks`,
      id_token_signing_alg_values_supported: ['RS256'],
    },
    claims: {
      iss: opts.base,
      aud: opts.clientId,
      sub: '108374928174928374928',
      email: 'owner@example.com',
      email_verified: true,
      name: 'Test Owner',
      picture: 'https://lh3.example.test/photo.jpg',
      iat: now,
      exp: now + 3600,
    },
    idToken: undefined,
    signWithForeignKey: false,
    jwksError: undefined,
    fetch: vi.fn<FetchLike>(),
    calls: () => state.fetch.mock.calls.map((call) => String(call[0])),
    async sign(claims) {
      const key: CryptoKey = state.signWithForeignKey ? foreign.privateKey : trusted.privateKey
      return new SignJWT(claims).setProtectedHeader({ alg: 'RS256', kid: 'trusted' }).sign(key)
    },
  }

  state.fetch.mockImplementation(async (input: string | URL) => {
    const url = String(input)
    const discovery = state.discovery
    if (url.endsWith('/.well-known/openid-configuration')) return json(discovery)
    if (url === discovery.jwks_uri) {
      if (state.jwksError !== undefined) throw state.jwksError
      return json({ keys: [publicJwk] })
    }
    if (url === discovery.token_endpoint) {
      const idToken = state.idToken === undefined ? await state.sign(state.claims) : state.idToken
      return json({
        access_token: 'ya29.test-access',
        refresh_token: '1//test-refresh',
        expires_in: 3600,
        ...(idToken === null ? {} : { id_token: idToken }),
      })
    }
    if (url === discovery.userinfo_endpoint) {
      return json({ sub: 'from-userinfo', email: 'userinfo@example.com', email_verified: true })
    }
    return json({ error: 'not_found' }, 404)
  })
  vi.stubGlobal('fetch', state.fetch)
  return state
}
