import type { DefineAuthOptions } from 'loopzero-sdk/server/auth'
import type { AccessDecision, RoutePolicy, RoutePolicyInput, RouteSubject } from 'loopzero/server'
import { AccessConfigError, AccessRefusedError, type AccessRefusal } from './errors.js'
import {
  describeWho,
  identityFrom,
  profileOf,
  type AccessProfile,
  type SignInIdentity,
} from './identity.js'
import { bearerToken, serviceRegistry, type ServiceToken } from './service-tokens.js'

/** What `onSignIn` stores in the session cookie. The owner has no person id: one owner, many accounts. */
export type AccessSession =
  | { kind: 'owner'; profile?: AccessProfile }
  | { kind: 'member'; memberId: string; profile?: AccessProfile }

/**
 * Accounts that sign in as the owner.
 *
 * GitHub accounts are listed by numeric id, not login: a login freed by a rename can be registered
 * by someone else. Google accounts are listed by email, compared without case, and only count when
 * Google reports the address verified.
 */
export interface OwnerList {
  github?: { ids: readonly number[] }
  google?: { emails: readonly string[] }
}

/** Invited members, implemented by the app over its own storage. */
export interface MemberDirectory<Role extends string> {
  /** The member id of the person who signed in, or `null` when they were not invited. */
  memberOf: (identity: SignInIdentity) => Promise<string | null>
  /** The member's role within `scope` (a project, a workspace), or `null` for none. */
  roleIn: (scope: string, memberId: string) => Promise<Role | null>
  /** Every scope the member has a role in. */
  scopesOf: (memberId: string) => Promise<readonly string[]>
}

/** What `onRefused` receives. `who` never carries a full email address. */
export interface RefusedSignIn {
  provider: string
  who: string
  reason: AccessRefusal
}

export interface AccessOptions<Role extends string> {
  /** At least one account across providers; an empty list throws `AccessConfigError('no_owners')`. */
  owners: OwnerList
  members?: MemberDirectory<Role>
  /** Weakest first: `['viewer', 'editor']` means an editor may do what a viewer may. */
  roles?: readonly Role[]
  /** Called for every refused sign-in, before the error is thrown. Use it to log. */
  onRefused?: (event: RefusedSignIn) => void
  /** Tokens other services present to call this app. See `createServiceToken`. */
  serviceTokens?: readonly ServiceToken[]
}

export interface Access<Role extends string> {
  /** Pass to `defineAuth({ onSignIn })`. Owner first, then member, else `AccessRefusedError`. */
  onSignIn: NonNullable<DefineAuthOptions<AccessSession>['onSignIn']>
  /** For `server/context.ts`: the owner is `{ id: 'owner' }`, a member `{ id: 'member:<id>' }`. */
  subjectOf(session: AccessSession | null): RouteSubject | null
  /**
   * For `server/context.ts`: the subject `{ id: 'service:<name>' }` when the `Authorization`
   * header carries a configured service token, else `null`.
   */
  serviceSubject(authorization: string | null | undefined): RouteSubject | null
  ownerOnly: RoutePolicy
  /** The owner or any member. Services are not people and do not pass. */
  signedIn: RoutePolicy
  /**
   * The owner, or a member whose role in the route's scope is at least `min`. `scopeOf` reads the
   * scope from the input (a route param, or a lookup of the record's project).
   */
  inScope(
    min: Role,
    scopeOf: (input: RoutePolicyInput) => string | null | Promise<string | null>,
  ): RoutePolicy
  /** A configured service whose scopes include `scope`. People do not pass. */
  service(scope: string): RoutePolicy
  /** `null` (everything) for the owner, the member's scopes for a member, `[]` for anyone else. */
  visibleScopes(subject: RouteSubject | null): Promise<readonly string[] | null>
}

const OWNER_ID = 'owner'
const MEMBER_PREFIX = 'member:'
const SERVICE_PREFIX = 'service:'
const ALLOWED: AccessDecision = { allowed: true }
const deny = (reason: string): AccessDecision => ({ allowed: false, reason })

function ownerMatcher(owners: OwnerList): (identity: SignInIdentity) => boolean {
  const ids = new Set<number>()
  for (const id of owners.github?.ids ?? []) {
    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new AccessConfigError(
        'invalid_owner_id',
        `GitHub owner id ${String(id)} is not a positive integer`,
      )
    }
    ids.add(id)
  }
  const emails = new Set<string>()
  for (const email of owners.google?.emails ?? []) {
    const at = email.indexOf('@')
    if (at <= 0 || at === email.length - 1) {
      throw new AccessConfigError('invalid_owner_email', 'A Google owner email has no valid @')
    }
    emails.add(email.trim().toLowerCase())
  }
  if (ids.size === 0 && emails.size === 0) {
    throw new AccessConfigError(
      'no_owners',
      'defineAccess needs at least one owner (owners.github.ids or owners.google.emails)',
    )
  }
  return (identity) =>
    identity.provider === 'github'
      ? ids.has(identity.id)
      : identity.emailVerified && emails.has(identity.email.trim().toLowerCase())
}

/**
 * Who may sign in and what they may reach: one owner (several accounts, one subject), invited
 * members with a role per scope, and services holding a scoped token.
 */
export function defineAccess<Role extends string = never>(opts: AccessOptions<Role>): Access<Role> {
  const isOwner = ownerMatcher(opts.owners)
  const services = serviceRegistry(opts.serviceTokens ?? [])
  const roles = opts.roles ?? []
  if (new Set(roles).size !== roles.length) {
    throw new AccessConfigError('invalid_roles', 'roles lists the same role twice')
  }

  function refuse(provider: string, profile: unknown, reason: AccessRefusal): never {
    opts.onRefused?.({ provider, who: describeWho(provider, profile), reason })
    throw new AccessRefusedError(reason, provider)
  }

  async function decideSession(provider: string, profile: unknown): Promise<AccessSession> {
    const identity = identityFrom(provider, profile)
    if (identity === null) return refuse(provider, profile, 'not_allowed')
    // Checked before the owner list on purpose: an unverified address on the list proves nothing.
    if (identity.provider === 'google' && !identity.emailVerified) {
      return refuse(provider, profile, 'email_not_verified')
    }
    if (isOwner(identity)) return { kind: 'owner', profile: profileOf(identity) }
    const memberId = opts.members ? await opts.members.memberOf(identity) : null
    if (memberId) return { kind: 'member', memberId, profile: profileOf(identity) }
    return refuse(provider, profile, 'not_allowed')
  }

  const memberIdOf = (subject: RouteSubject | null): string | null =>
    subject?.id.startsWith(MEMBER_PREFIX) ? subject.id.slice(MEMBER_PREFIX.length) : null

  return {
    onSignIn: ({ profile, provider }) => decideSession(provider, profile),

    subjectOf(session) {
      if (session === null) return null
      if (session.kind === 'owner') return { id: OWNER_ID, kind: 'owner' }
      return {
        id: `${MEMBER_PREFIX}${session.memberId}`,
        kind: 'member',
        memberId: session.memberId,
      }
    },

    serviceSubject(authorization) {
      const token = bearerToken(authorization)
      const name = token === null ? null : services.match(token)
      return name === null
        ? null
        : { id: `${SERVICE_PREFIX}${name}`, kind: 'service', service: name }
    },

    ownerOnly: ({ subject }) => (subject?.id === OWNER_ID ? ALLOWED : deny('owner_only')),

    signedIn: ({ subject }) =>
      subject?.id === OWNER_ID || memberIdOf(subject) ? ALLOWED : deny('not_signed_in'),

    inScope(min, scopeOf) {
      const minRank = roles.indexOf(min)
      if (minRank < 0) {
        throw new AccessConfigError(
          'unknown_role',
          `inScope("${min}"): the role is not in defineAccess({ roles })`,
        )
      }
      const members = opts.members
      if (!members) {
        throw new AccessConfigError(
          'no_member_directory',
          'inScope needs defineAccess({ members }) to look up roles',
        )
      }
      return async (input) => {
        if (input.subject?.id === OWNER_ID) return ALLOWED
        const memberId = memberIdOf(input.subject)
        if (memberId === null) return deny('not_signed_in')
        const scope = await scopeOf(input)
        if (!scope) return deny('no_scope')
        const role = await members.roleIn(scope, memberId)
        if (role === null) return deny('not_a_member_of_scope')
        return roles.indexOf(role) >= minRank ? ALLOWED : deny(`role_below_${min}`)
      }
    },

    service(scope) {
      return ({ subject }) => {
        if (!subject?.id.startsWith(SERVICE_PREFIX)) return deny('service_only')
        // The scopes come from this app's configuration, never from claims on the subject.
        const scopes = services.scopesOf(subject.id.slice(SERVICE_PREFIX.length))
        if (!scopes) return deny('unknown_service')
        return scopes.has(scope) ? ALLOWED : deny('service_scope_missing')
      }
    },

    async visibleScopes(subject) {
      if (subject?.id === OWNER_ID) return null
      const memberId = memberIdOf(subject)
      if (memberId === null || !opts.members) return []
      return opts.members.scopesOf(memberId)
    },
  }
}
