import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import {
  exportJWK,
  generateKeyPair,
  SignJWT,
  type JWK,
  type JWTPayload,
  type CryptoKey,
} from 'jose'

export interface SigningKey {
  kid: string
  alg: string
  privateKey: CryptoKey
  publicJwk: JWK
}

export async function signingKey(kid: string, alg = 'ES256'): Promise<SigningKey> {
  const { privateKey, publicKey } = await generateKeyPair(alg, { extractable: true })
  return {
    kid,
    alg,
    privateKey,
    publicJwk: { ...(await exportJWK(publicKey)), kid, alg, use: 'sig' },
  }
}

/** A JWKS endpoint on a loopback port, whose keys and status a test can change while it runs. */
export interface JwksServer {
  url: string
  keys: JWK[]
  status: number
  reads: number
  close(): Promise<void>
}

export async function serveJwks(keys: JWK[]): Promise<JwksServer> {
  const state = { keys, status: 200, reads: 0 }
  const server: Server = createServer((_req, res) => {
    state.reads += 1
    res.writeHead(state.status, { 'content-type': 'application/json' })
    res.end(state.status === 200 ? JSON.stringify({ keys: state.keys }) : '{"error":"down"}')
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  return Object.assign(state, {
    url: `http://127.0.0.1:${port}/.well-known/jwks.json`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  })
}

export async function sign(
  key: SigningKey,
  claims: JWTPayload,
  opts: {
    issuer: string
    audience?: string
    expiresIn?: string | number
    notBefore?: string | number
  },
): Promise<string> {
  let jwt = new SignJWT(claims)
    .setProtectedHeader({ alg: key.alg, kid: key.kid })
    .setIssuer(opts.issuer)
    .setIssuedAt()
    .setExpirationTime(opts.expiresIn ?? '5m')
  if (opts.audience !== undefined) jwt = jwt.setAudience(opts.audience)
  if (opts.notBefore !== undefined) jwt = jwt.setNotBefore(opts.notBefore)
  return jwt.sign(key.privateKey)
}
