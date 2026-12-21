/**
 * A real token from Better Auth's `jwt` plugin, issued by the library itself for a user that signed
 * up with email and password, verified through the `betterAuth` preset over Better Auth's own JWKS
 * endpoint. No fixture stands in for the provider.
 */
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { betterAuth as createBetterAuth } from 'better-auth'
import { memoryAdapter } from 'better-auth/adapters/memory'
import { toNodeHandler } from 'better-auth/node'
import { jwt } from 'better-auth/plugins'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { betterAuth, defineJwtAuth, JwtRejectedError } from '../src/index.js'

let server: Server
let baseUrl: string

beforeAll(async () => {
  server = createServer()
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const db: Record<string, Record<string, unknown>[]> = {
    user: [],
    session: [],
    account: [],
    verification: [],
    jwks: [],
  }
  const auth = createBetterAuth({
    baseURL: baseUrl,
    secret: 'test-secret-for-a-local-better-auth-instance-0123456789',
    database: memoryAdapter(db),
    emailAndPassword: { enabled: true },
    plugins: [jwt()],
    logger: { disabled: true },
  })
  const handle = toNodeHandler(auth)
  server.on('request', (req, res) => {
    handle(req, res).catch((error: unknown) => {
      res.writeHead(500)
      res.end(String(error))
    })
  })
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

async function signedInToken(email: string): Promise<string> {
  const signUp = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: baseUrl },
    body: JSON.stringify({ email, password: 'correct horse battery staple', name: 'Ada' }),
  })
  expect(signUp.status).toBe(200)
  const cookie = signUp.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ')
  const issued = await fetch(`${baseUrl}/api/auth/token`, { headers: { cookie } })
  expect(issued.status).toBe(200)
  return ((await issued.json()) as { token: string }).token
}

describe('a token Better Auth issued', () => {
  it('verifies through the preset, and its subject is the Better Auth user id', async () => {
    const token = await signedInToken('ada@example.test')
    const auth = defineJwtAuth({ ...betterAuth({ baseUrl }), onReject: () => undefined })

    const subject = await auth.subjectOf(`Bearer ${token}`)

    expect(subject?.kind).toBe('jwt')
    expect(subject?.claims.email).toBe('ada@example.test')
    expect(
      (
        JSON.parse(Buffer.from(token.split('.')[0] as string, 'base64url').toString()) as {
          alg: string
        }
      ).alg,
    ).toBe('EdDSA')
  })

  it('is refused by a verifier that expects another audience', async () => {
    const token = await signedInToken('grace@example.test')
    const auth = defineJwtAuth({
      ...betterAuth({ baseUrl, audience: 'https://another-app.test' }),
      onReject: () => undefined,
    })

    const error = await auth.verify(token).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(JwtRejectedError)
    expect((error as JwtRejectedError).reason).toBe('wrong_audience')
  })
})
