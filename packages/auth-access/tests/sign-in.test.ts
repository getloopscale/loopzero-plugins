// Who gets a session: the owner list first, then the member directory, and nobody else.

import { describe, expect, it, vi } from 'vitest'
import {
  AccessConfigError,
  AccessRefusedError,
  defineAccess,
  type MemberDirectory,
  type SignInIdentity,
} from '../src/index.js'

const OWNER_GITHUB_ID = 1024
const githubProfile = (id: number, login = 'someone') => ({
  id,
  login,
  name: 'Some One',
  avatar_url: 'https://avatars.example.test/u/1',
})
const googleProfile = (email: string, emailVerified = true) => ({
  sub: '108374928174928374928',
  email,
  email_verified: emailVerified,
  name: 'Some One',
  picture: 'https://lh3.example.test/p.jpg',
})

function directory(members: Record<string, string>): MemberDirectory<'viewer' | 'editor'> {
  return {
    memberOf: vi.fn((identity: SignInIdentity) =>
      Promise.resolve(identity.provider === 'github' ? (members[identity.login] ?? null) : null),
    ),
    roleIn: vi.fn(() => Promise.resolve(null)),
    scopesOf: vi.fn(() => Promise.resolve([])),
  }
}

async function refusal(outcome: Promise<unknown>): Promise<AccessRefusedError> {
  const err = await outcome.then(
    () => undefined,
    (e: unknown) => e,
  )
  expect(err).toBeInstanceOf(AccessRefusedError)
  return err as AccessRefusedError
}

describe('defineAccess() configuration', () => {
  it('throws when no provider lists an owner', () => {
    expect(() => defineAccess({ owners: {} })).toThrow(AccessConfigError)
    expect(() => defineAccess({ owners: { github: { ids: [] }, google: { emails: [] } } })).toThrow(
      expect.objectContaining({ code: 'no_owners' }),
    )
  })

  it('throws on a GitHub owner id that is not a positive integer', () => {
    expect(() => defineAccess({ owners: { github: { ids: [0] } } })).toThrow(
      expect.objectContaining({ code: 'invalid_owner_id' }),
    )
  })

  it('throws on an owner email without an @', () => {
    expect(() => defineAccess({ owners: { google: { emails: ['owner'] } } })).toThrow(
      expect.objectContaining({ code: 'invalid_owner_email' }),
    )
  })
})

describe('onSignIn', () => {
  it('signs in a GitHub owner by numeric id, whatever the login', async () => {
    const access = defineAccess({ owners: { github: { ids: [OWNER_GITHUB_ID] } } })
    const session = await access.onSignIn({
      profile: githubProfile(OWNER_GITHUB_ID, 'renamed-login'),
      provider: 'github',
    })
    expect(session).toEqual({
      kind: 'owner',
      profile: { name: 'Some One', picture: 'https://avatars.example.test/u/1' },
    })
  })

  it('signs in a Google owner whose verified email differs only in case', async () => {
    const access = defineAccess({ owners: { google: { emails: ['owner@example.com'] } } })
    const session = await access.onSignIn({
      profile: googleProfile('Owner@Example.COM'),
      provider: 'google',
    })
    expect(session.kind).toBe('owner')
  })

  it('refuses an unverified Google email even when it is on the owner list', async () => {
    const onRefused = vi.fn()
    const access = defineAccess({
      owners: { google: { emails: ['owner@example.com'] } },
      onRefused,
    })
    const err = await refusal(
      access.onSignIn({ profile: googleProfile('owner@example.com', false), provider: 'google' }),
    )
    expect(err.code).toBe('email_not_verified')
    expect(err.provider).toBe('google')
    expect(onRefused).toHaveBeenCalledWith(
      expect.objectContaining({ provider: 'google', reason: 'email_not_verified' }),
    )
  })

  it('refuses someone neither owner nor invited, and reports it without the full email', async () => {
    const onRefused = vi.fn()
    const access = defineAccess({
      owners: { github: { ids: [OWNER_GITHUB_ID] } },
      members: directory({}),
      onRefused,
    })
    const err = await refusal(
      access.onSignIn({ profile: googleProfile('stranger@example.com'), provider: 'google' }),
    )
    expect(err.code).toBe('not_allowed')
    expect(onRefused).toHaveBeenCalledTimes(1)
    const event = onRefused.mock.calls[0]![0] as { who: string; reason: string }
    expect(event.reason).toBe('not_allowed')
    expect(event.who).not.toContain('stranger@example.com')
    expect(event.who).toContain('@example.com')
  })

  it('signs in an invited member with the id the directory returns', async () => {
    const members = directory({ teammate: 'member-7' })
    const access = defineAccess({ owners: { github: { ids: [OWNER_GITHUB_ID] } }, members })
    const session = await access.onSignIn({
      profile: githubProfile(2048, 'teammate'),
      provider: 'github',
    })
    expect(session).toMatchObject({ kind: 'member', memberId: 'member-7' })
    expect(members.memberOf).toHaveBeenCalledWith(
      expect.objectContaining({ provider: 'github', id: 2048, login: 'teammate' }),
    )
  })

  it('checks the owner list before asking the member directory', async () => {
    const members = directory({ someone: 'member-1' })
    const access = defineAccess({ owners: { github: { ids: [OWNER_GITHUB_ID] } }, members })
    const session = await access.onSignIn({
      profile: githubProfile(OWNER_GITHUB_ID),
      provider: 'github',
    })
    expect(session.kind).toBe('owner')
    expect(members.memberOf).not.toHaveBeenCalled()
  })

  it('refuses a profile from a provider it cannot read', async () => {
    const access = defineAccess({ owners: { github: { ids: [OWNER_GITHUB_ID] } } })
    const err = await refusal(access.onSignIn({ profile: { id: 'x' }, provider: 'twitter' }))
    expect(err.code).toBe('not_allowed')
  })

  it('refuses a GitHub profile whose id is not a number', async () => {
    const access = defineAccess({ owners: { github: { ids: [OWNER_GITHUB_ID] } } })
    const err = await refusal(
      access.onSignIn({ profile: { id: String(OWNER_GITHUB_ID), login: 'x' }, provider: 'github' }),
    )
    expect(err.code).toBe('not_allowed')
  })
})
