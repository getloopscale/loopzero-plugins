/**
 * A real access token from Supabase Auth (the `supabase/auth` server, run in a container with an
 * ES256 signing key), verified through the `supabase` preset of `loopzero-auth-jwt`.
 *
 * The hosted platform serves Auth under `/auth/v1` through its gateway. A container serves it at the
 * root, so a small proxy in this file maps `/auth/v1/*` the way the gateway does, and the preset is
 * exercised with the same URLs it builds for a hosted project.
 *
 * Needs Docker. Nothing leaves the machine but the image pulls.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'
import { createServer, request as httpRequest, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { exportJWK, generateKeyPair } from 'jose'
import { defineJwtAuth, JwtRejectedError, supabase } from 'loopzero-auth-jwt'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const AUTH_IMAGE = 'supabase/auth:v2.200.0'
const POSTGRES_IMAGE = 'postgres:15-alpine'
const INIT_SQL = [
  'CREATE USER supabase_admin LOGIN CREATEROLE CREATEDB REPLICATION BYPASSRLS;',
  "CREATE USER supabase_auth_admin NOINHERIT CREATEROLE LOGIN NOREPLICATION PASSWORD 'root';",
  'CREATE SCHEMA IF NOT EXISTS auth AUTHORIZATION supabase_auth_admin;',
  'GRANT CREATE ON DATABASE postgres TO supabase_auth_admin;',
  "ALTER USER supabase_auth_admin SET search_path = 'auth';",
].join(' ')

const run = randomUUID().slice(0, 8)
const network = `lz-auth-jwt-${run}`
const db = `lz-auth-jwt-db-${run}`
const authServer = `lz-auth-jwt-auth-${run}`

let proxy: Server
let projectUrl: string

const docker = (...args: string[]): string =>
  execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()

async function until(
  what: string,
  check: () => Promise<boolean> | boolean,
  ms = 90_000,
): Promise<void> {
  const deadline = Date.now() + ms
  while (Date.now() < deadline) {
    if (
      await Promise.resolve()
        .then(check)
        .catch(() => false)
    )
      return
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error(`timed out after ${ms} ms waiting for ${what}`)
}

/** Forward `/auth/v1/*` to the container's root, as the hosted gateway does. */
function startProxy(target: () => number): Promise<number> {
  proxy = createServer((req, res) => {
    const path = (req.url ?? '/').replace(/^\/auth\/v1/, '') || '/'
    const upstream = httpRequest(
      { host: '127.0.0.1', port: target(), path, method: req.method, headers: req.headers },
      (answer) => {
        res.writeHead(answer.statusCode ?? 502, answer.headers)
        answer.pipe(res)
      },
    )
    upstream.on('error', (error) => {
      res.writeHead(502)
      res.end(error.message)
    })
    req.pipe(upstream)
  })
  return new Promise((resolve) =>
    proxy.listen(0, '127.0.0.1', () => resolve((proxy.address() as AddressInfo).port)),
  )
}

beforeAll(async () => {
  const { privateKey } = await generateKeyPair('ES256', { extractable: true })
  const signingKey = {
    ...(await exportJWK(privateKey)),
    alg: 'ES256',
    kid: `test-${run}`,
    key_ops: ['sign', 'verify'],
  }

  docker('network', 'create', network)
  docker(
    'run',
    '-d',
    '--rm',
    '--name',
    db,
    '--network',
    network,
    '-e',
    'POSTGRES_PASSWORD=postgres',
    POSTGRES_IMAGE,
  )
  await until('postgres', () =>
    docker('exec', db, 'pg_isready', '-U', 'postgres').includes('accepting'),
  )
  await until('postgres to accept a query', () => {
    docker('exec', db, 'psql', '-U', 'postgres', '-c', 'select 1')
    return true
  })
  docker('exec', db, 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c', INIT_SQL)

  let authPort = 0
  const proxyPort = await startProxy(() => authPort)
  projectUrl = `http://127.0.0.1:${proxyPort}`

  docker(
    'run',
    '-d',
    '--name',
    authServer,
    '--network',
    network,
    '-p',
    '127.0.0.1::9999',
    '-e',
    'GOTRUE_DB_DRIVER=postgres',
    '-e',
    `DATABASE_URL=postgres://supabase_auth_admin:root@${db}:5432/postgres`,
    '-e',
    'GOTRUE_API_HOST=0.0.0.0',
    '-e',
    'PORT=9999',
    '-e',
    `API_EXTERNAL_URL=${projectUrl}/auth/v1`,
    '-e',
    'GOTRUE_SITE_URL=http://127.0.0.1:3000',
    '-e',
    `GOTRUE_JWT_ISSUER=${projectUrl}/auth/v1`,
    '-e',
    'GOTRUE_JWT_AUD=authenticated',
    '-e',
    'GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated',
    '-e',
    'GOTRUE_JWT_EXP=3600',
    // Required by the server even when it signs with a key from GOTRUE_JWT_KEYS. Random per run,
    // and the test asserts the token it issues is ES256, so this secret never signs anything.
    '-e',
    `GOTRUE_JWT_SECRET=${randomBytes(32).toString('hex')}`,
    '-e',
    `GOTRUE_JWT_KEYS=${JSON.stringify([signingKey])}`,
    '-e',
    'GOTRUE_MAILER_AUTOCONFIRM=true',
    '-e',
    'GOTRUE_EXTERNAL_EMAIL_ENABLED=true',
    '-e',
    'GOTRUE_LOG_LEVEL=warn',
    AUTH_IMAGE,
  )
  try {
    await until(
      'supabase auth to publish its port',
      () => {
        authPort = Number(docker('port', authServer, '9999/tcp').split('\n')[0]?.split(':').pop())
        return authPort > 0
      },
      20_000,
    )
    await until(
      'supabase auth /health',
      async () => (await fetch(`${projectUrl}/auth/v1/health`)).ok,
    )
  } catch (error) {
    // The server exits on a bad setting; its own log is the only place that says which.
    const out = spawnSync('docker', ['logs', authServer], { encoding: 'utf8' })
    const logs = `${out.stdout}${out.stderr}`
    throw new Error(`${String(error)}\nsupabase auth log:\n${logs.slice(-2000)}`)
  }
}, 180_000)

afterAll(async () => {
  for (const name of [authServer, db]) {
    try {
      docker('rm', '-f', name)
    } catch {
      // Already gone: started with --rm, so a container that exited took itself away.
    }
  }
  try {
    docker('network', 'rm', network)
  } catch (error) {
    console.warn(`could not remove docker network ${network}: ${String(error)}`)
  }
  await new Promise<void>((resolve) => (proxy ? proxy.close(() => resolve()) : resolve()))
})

async function signUp(email: string): Promise<{ token: string; userId: string }> {
  const response = await fetch(`${projectUrl}/auth/v1/signup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'correct-horse-battery-staple' }),
  })
  const body = (await response.json()) as { access_token?: string; user?: { id: string } }
  expect(response.status, JSON.stringify(body)).toBe(200)
  return { token: body.access_token as string, userId: body.user?.id as string }
}

describe('an access token Supabase Auth issued', () => {
  it('verifies through the preset, and its subject is the Supabase user id', async () => {
    const { token, userId } = await signUp(`ada-${run}@example.test`)
    const auth = defineJwtAuth({ ...supabase({ url: projectUrl }), onReject: () => undefined })

    const subject = await auth.subjectOf(`Bearer ${token}`)

    expect(subject?.id).toBe(userId)
    expect(subject?.claims.aud).toBe('authenticated')
    expect(
      (
        JSON.parse(Buffer.from(token.split('.')[0] as string, 'base64url').toString()) as {
          alg: string
        }
      ).alg,
    ).toBe('ES256')
  })

  it('is refused by a verifier for another project', async () => {
    const { token } = await signUp(`grace-${run}@example.test`)
    const auth = defineJwtAuth({
      ...supabase({ url: projectUrl }),
      issuer: 'https://another-project.supabase.co/auth/v1',
      onReject: () => undefined,
    })

    const error = await auth.verify(token).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(JwtRejectedError)
    expect((error as JwtRejectedError).reason).toBe('wrong_issuer')
  })
})
