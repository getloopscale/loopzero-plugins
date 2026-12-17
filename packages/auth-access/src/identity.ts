/**
 * Who signed in, normalized from the profile the provider returned.
 *
 * Read structurally rather than by importing `loopzero-auth-github` or `loopzero-auth-google`, so
 * this package works with either installed, or with any provider that returns the same shape.
 */
export type SignInIdentity =
  | {
      provider: 'github'
      /** GitHub's numeric user id. Stable across renames, unlike `login`. */
      id: number
      login: string
      name?: string | null
      picture?: string | null
    }
  | {
      provider: 'google'
      sub: string
      email: string
      emailVerified: boolean
      name?: string
      picture?: string
    }

/** Name and picture shown for the person behind a session. */
export interface AccessProfile {
  name: string
  picture: string | null
}

type Fields = Record<string, unknown>

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value !== '' ? value : undefined

/** The identity in `profile`, or `null` when the provider is unknown or the profile malformed. */
export function identityFrom(provider: string, profile: unknown): SignInIdentity | null {
  if (typeof profile !== 'object' || profile === null) return null
  const fields = profile as Fields
  if (provider === 'github') {
    const id = fields.id
    const login = text(fields.login)
    if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0 || !login) return null
    return {
      provider,
      id,
      login,
      name: text(fields.name) ?? null,
      picture: text(fields.avatar_url) ?? null,
    }
  }
  if (provider === 'google') {
    const sub = text(fields.sub)
    const email = text(fields.email)
    if (!sub || !email) return null
    return {
      provider,
      sub,
      email,
      emailVerified: fields.email_verified === true,
      name: text(fields.name),
      picture: text(fields.picture),
    }
  }
  return null
}

export function profileOf(identity: SignInIdentity): AccessProfile {
  if (identity.provider === 'github') {
    return { name: identity.name ?? identity.login, picture: identity.picture ?? null }
  }
  return { name: identity.name ?? identity.email, picture: identity.picture ?? null }
}

/** `o***@example.com`: enough to recognise in a log, not enough to harvest. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@')
  if (at <= 0) return '***'
  return `${email[0]}***${email.slice(at)}`
}

/** How a refusal names the person in `onRefused`, without the full email. */
export function describeWho(provider: string, profile: unknown): string {
  const identity = identityFrom(provider, profile)
  if (identity === null) return `${provider}:unreadable-profile`
  if (identity.provider === 'github') return `github:${identity.id}`
  return `google:${maskEmail(identity.email)}`
}
