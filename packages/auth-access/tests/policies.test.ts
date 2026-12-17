// Route policies: owner only, signed in, a minimum role within a scope, and visible scopes.

import { describe, expect, it, vi } from 'vitest'
import { evaluateRoutePolicy, type RoutePolicy, type RouteSubject } from 'loopzero/server'
import { AccessConfigError, defineAccess, type MemberDirectory } from '../src/index.js'

type Role = 'viewer' | 'editor'

function directory(roles: Record<string, Record<string, Role>>): MemberDirectory<Role> {
  return {
    memberOf: vi.fn(() => Promise.resolve(null)),
    roleIn: vi.fn((scope: string, memberId: string) =>
      Promise.resolve(roles[memberId]?.[scope] ?? null),
    ),
    scopesOf: vi.fn((memberId: string) => Promise.resolve(Object.keys(roles[memberId] ?? {}))),
  }
}

function build(members = directory({})) {
  return {
    members,
    access: defineAccess<Role>({
      owners: { github: { ids: [1] } },
      members,
      roles: ['viewer', 'editor'],
    }),
  }
}

const decide = (policy: RoutePolicy, subject: RouteSubject | null, params: unknown = {}) =>
  evaluateRoutePolicy(policy, { subject, query: {}, body: {}, params })

const projectParam = (input: { params: unknown }) =>
  (input.params as { projectId?: string }).projectId ?? null

describe('subjectOf', () => {
  it('maps the owner to id owner and a member to member:<id>', () => {
    const { access } = build()
    expect(access.subjectOf({ kind: 'owner' })?.id).toBe('owner')
    expect(access.subjectOf({ kind: 'member', memberId: 'm-1' })?.id).toBe('member:m-1')
    expect(access.subjectOf(null)).toBeNull()
  })
})

describe('ownerOnly and signedIn', () => {
  it('lets only the owner through ownerOnly', async () => {
    const { access } = build()
    expect(await decide(access.ownerOnly, access.subjectOf({ kind: 'owner' }))).toEqual({
      allowed: true,
    })
    expect(
      await decide(access.ownerOnly, access.subjectOf({ kind: 'member', memberId: 'm-1' })),
    ).toMatchObject({ allowed: false })
    expect(await decide(access.ownerOnly, null)).toMatchObject({ allowed: false })
  })

  it('lets the owner and members through signedIn, and refuses anonymous callers', async () => {
    const { access } = build()
    expect(await decide(access.signedIn, access.subjectOf({ kind: 'owner' }))).toEqual({
      allowed: true,
    })
    expect(
      await decide(access.signedIn, access.subjectOf({ kind: 'member', memberId: 'm-1' })),
    ).toEqual({ allowed: true })
    expect(await decide(access.signedIn, null)).toMatchObject({ allowed: false })
  })
})

describe('inScope', () => {
  it('refuses a viewer on an editor route, with the reason', async () => {
    const { access } = build(directory({ 'm-1': { 'project-a': 'viewer' } }))
    const decision = await decide(
      access.inScope('editor', projectParam),
      access.subjectOf({ kind: 'member', memberId: 'm-1' }),
      { projectId: 'project-a' },
    )
    expect(decision).toEqual({ allowed: false, reason: 'role_below_editor' })
  })

  it('lets an editor through an editor route', async () => {
    const { access } = build(directory({ 'm-1': { 'project-a': 'editor' } }))
    const decision = await decide(
      access.inScope('editor', projectParam),
      access.subjectOf({ kind: 'member', memberId: 'm-1' }),
      { projectId: 'project-a' },
    )
    expect(decision).toEqual({ allowed: true })
  })

  it('lets an editor through a viewer route, since roles are ordered', async () => {
    const { access } = build(directory({ 'm-1': { 'project-a': 'editor' } }))
    const decision = await decide(
      access.inScope('viewer', projectParam),
      access.subjectOf({ kind: 'member', memberId: 'm-1' }),
      { projectId: 'project-a' },
    )
    expect(decision).toEqual({ allowed: true })
  })

  it('lets the owner through without asking the directory', async () => {
    const members = directory({})
    const { access } = build(members)
    const decision = await decide(
      access.inScope('editor', projectParam),
      access.subjectOf({ kind: 'owner' }),
      { projectId: 'project-a' },
    )
    expect(decision).toEqual({ allowed: true })
    expect(members.roleIn).not.toHaveBeenCalled()
  })

  it('refuses a member of another scope, a missing scope and an anonymous caller', async () => {
    const { access } = build(directory({ 'm-1': { 'project-b': 'editor' } }))
    const member = access.subjectOf({ kind: 'member', memberId: 'm-1' })
    const policy = access.inScope('viewer', projectParam)
    expect(await decide(policy, member, { projectId: 'project-a' })).toEqual({
      allowed: false,
      reason: 'not_a_member_of_scope',
    })
    expect(await decide(policy, member, {})).toEqual({ allowed: false, reason: 'no_scope' })
    expect(await decide(policy, null, { projectId: 'project-a' })).toEqual({
      allowed: false,
      reason: 'not_signed_in',
    })
  })

  it('throws when asked for a role it was not given', () => {
    const { access } = build()
    expect(() => access.inScope('admin' as Role, projectParam)).toThrow(AccessConfigError)
  })

  it('throws when there is no member directory to ask', () => {
    const access = defineAccess<Role>({ owners: { github: { ids: [1] } }, roles: ['viewer'] })
    expect(() => access.inScope('viewer', projectParam)).toThrow(
      expect.objectContaining({ code: 'no_member_directory' }),
    )
  })
})

describe('visibleScopes', () => {
  it('answers null (everything) for the owner, the list for a member and none for others', async () => {
    const { access } = build(directory({ 'm-1': { 'project-a': 'viewer', 'project-b': 'editor' } }))
    expect(await access.visibleScopes(access.subjectOf({ kind: 'owner' }))).toBeNull()
    expect(
      await access.visibleScopes(access.subjectOf({ kind: 'member', memberId: 'm-1' })),
    ).toEqual(['project-a', 'project-b'])
    expect(await access.visibleScopes(null)).toEqual([])
  })
})
