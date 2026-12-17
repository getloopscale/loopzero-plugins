// Machine-to-machine calls: a scoped token per service, stored only as its SHA-256 hash.

import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { evaluateRoutePolicy, type RoutePolicy, type RouteSubject } from 'loopzero/server'
import {
  bearerMatches,
  createServiceToken,
  defineAccess,
  hashServiceToken,
  type ServiceToken,
} from '../src/index.js'

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')
const decide = (policy: RoutePolicy, subject: RouteSubject | null) =>
  evaluateRoutePolicy(policy, { subject, query: {}, body: {}, params: {} })

function accessWith(serviceTokens: ServiceToken[]) {
  return defineAccess({ owners: { github: { ids: [1] } }, serviceTokens })
}

describe('createServiceToken', () => {
  it('returns a fresh token and the SHA-256 hex of it', () => {
    const first = createServiceToken()
    const second = createServiceToken()
    expect(first.token).not.toBe(second.token)
    expect(first.token.length).toBeGreaterThanOrEqual(43)
    expect(first.hash).toBe(sha256(first.token))
    expect(first.hash).toMatch(/^[0-9a-f]{64}$/)
    expect(hashServiceToken(first.token)).toBe(first.hash)
  })
})

describe('serviceSubject', () => {
  it('turns a matching bearer token into the subject service:<name>', () => {
    const { token, hash } = createServiceToken()
    const access = accessWith([{ name: 'publisher', hash, scopes: ['videos:create'] }])
    expect(access.serviceSubject(`Bearer ${token}`)?.id).toBe('service:publisher')
  })

  it('accepts the scheme in any case and refuses anything that is not a bearer header', () => {
    const { token, hash } = createServiceToken()
    const access = accessWith([{ name: 'publisher', hash, scopes: ['videos:create'] }])
    expect(access.serviceSubject(`bearer ${token}`)?.id).toBe('service:publisher')
    expect(access.serviceSubject(token)).toBeNull()
    expect(access.serviceSubject(`Basic ${token}`)).toBeNull()
    expect(access.serviceSubject(null)).toBeNull()
    expect(access.serviceSubject(undefined)).toBeNull()
  })

  it('refuses a token whose hash is not configured', () => {
    const access = accessWith([
      { name: 'publisher', hash: createServiceToken().hash, scopes: ['videos:create'] },
    ])
    expect(access.serviceSubject(`Bearer ${createServiceToken().token}`)).toBeNull()
  })

  it('refuses a token shorter than 32 characters even when its hash is configured', () => {
    const short = 'short-token-of-31-characters-xx'
    expect(short).toHaveLength(31)
    const access = accessWith([{ name: 'publisher', hash: sha256(short), scopes: ['x'] }])
    expect(access.serviceSubject(`Bearer ${short}`)).toBeNull()
  })

  it('accepts both the old and the new token of a service during rotation', () => {
    const old = createServiceToken()
    const next = createServiceToken()
    const access = accessWith([
      { name: 'publisher', hash: old.hash, scopes: ['videos:create'] },
      { name: 'publisher', hash: next.hash, scopes: ['videos:create'] },
    ])
    expect(access.serviceSubject(`Bearer ${old.token}`)?.id).toBe('service:publisher')
    expect(access.serviceSubject(`Bearer ${next.token}`)?.id).toBe('service:publisher')
  })

  it('accepts an upper-case hash, since hex is case-insensitive', () => {
    const { token, hash } = createServiceToken()
    const access = accessWith([{ name: 'publisher', hash: hash.toUpperCase(), scopes: ['x'] }])
    expect(access.serviceSubject(`Bearer ${token}`)?.id).toBe('service:publisher')
  })
})

describe('service token configuration', () => {
  const token = () => createServiceToken().hash

  it('refuses a third active token for one service', () => {
    expect(() =>
      accessWith([
        { name: 'publisher', hash: token(), scopes: ['x'] },
        { name: 'publisher', hash: token(), scopes: ['x'] },
        { name: 'publisher', hash: token(), scopes: ['x'] },
      ]),
    ).toThrow(expect.objectContaining({ code: 'too_many_service_tokens' }))
  })

  it('refuses a hash that is not 64 hex characters', () => {
    expect(() => accessWith([{ name: 'publisher', hash: 'not-a-hash', scopes: ['x'] }])).toThrow(
      expect.objectContaining({ code: 'invalid_service_token_hash' }),
    )
  })

  it('refuses the same hash configured twice', () => {
    const hash = token()
    expect(() =>
      accessWith([
        { name: 'publisher', hash, scopes: ['x'] },
        { name: 'reader', hash, scopes: ['x'] },
      ]),
    ).toThrow(expect.objectContaining({ code: 'duplicate_service_token' }))
  })

  it('refuses two tokens of one service with different scopes', () => {
    expect(() =>
      accessWith([
        { name: 'publisher', hash: token(), scopes: ['x'] },
        { name: 'publisher', hash: token(), scopes: ['x', 'y'] },
      ]),
    ).toThrow(expect.objectContaining({ code: 'service_scopes_differ' }))
  })

  it('refuses a token with no scopes and a name that cannot be a subject id', () => {
    expect(() => accessWith([{ name: 'publisher', hash: token(), scopes: [] }])).toThrow(
      expect.objectContaining({ code: 'invalid_service_scopes' }),
    )
    expect(() => accessWith([{ name: 'Publisher Bot', hash: token(), scopes: ['x'] }])).toThrow(
      expect.objectContaining({ code: 'invalid_service_name' }),
    )
  })
})

describe('service(scope) policy', () => {
  const issued = createServiceToken()
  const access = accessWith([
    { name: 'publisher', hash: issued.hash, scopes: ['videos:create', 'videos:read'] },
  ])
  const publisher = access.serviceSubject(`Bearer ${issued.token}`)

  it('lets a service through a route in one of its scopes', async () => {
    expect(await decide(access.service('videos:create'), publisher)).toEqual({ allowed: true })
  })

  it('refuses a service on a scope it was not given', async () => {
    expect(await decide(access.service('videos:delete'), publisher)).toEqual({
      allowed: false,
      reason: 'service_scope_missing',
    })
  })

  it('refuses people and anonymous callers on a service route', async () => {
    const policy = access.service('videos:create')
    expect(await decide(policy, access.subjectOf({ kind: 'owner' }))).toMatchObject({
      allowed: false,
    })
    expect(await decide(policy, null)).toMatchObject({ allowed: false })
  })

  it('refuses a subject that only claims to be a configured service', async () => {
    const forged: RouteSubject = { id: 'service:intruder', scopes: ['videos:create'] }
    expect(await decide(access.service('videos:create'), forged)).toMatchObject({
      allowed: false,
    })
  })
})

describe('bearerMatches', () => {
  const expected = 'a-machine-token-of-at-least-thirty-two-chars'

  it('matches the expected token and nothing else', () => {
    expect(bearerMatches(expected, expected)).toBe(true)
    expect(bearerMatches(`${expected}x`, expected)).toBe(false)
    expect(bearerMatches('', expected)).toBe(false)
  })

  it('never matches when the expected token is missing or shorter than 32 characters', () => {
    expect(bearerMatches('anything', undefined)).toBe(false)
    expect(bearerMatches('short', 'short')).toBe(false)
  })
})
