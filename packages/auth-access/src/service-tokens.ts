import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { AccessConfigError } from './errors.js'

/**
 * A token another service presents as `Authorization: Bearer <token>`.
 *
 * Only the SHA-256 hash is configured, so the token itself never sits in the app's config or
 * environment. Two entries may share a `name` while a token is being rotated; both must carry the
 * same `scopes`.
 */
export interface ServiceToken {
  /** Becomes the subject id `service:<name>`. Lower case letters, digits, `-` and `_`. */
  name: string
  /** SHA-256 of the token, 64 hex characters, as {@link createServiceToken} prints it. */
  hash: string
  /** What the service may call, checked by `access.service(scope)`. */
  scopes: readonly string[]
}

/** Shorter tokens never match: they are guessable, whatever their hash. */
export const MIN_TOKEN_LENGTH = 32
const MAX_TOKENS_PER_SERVICE = 2
const SERVICE_NAME = /^[a-z0-9][a-z0-9_-]*$/
const SHA256_HEX = /^[0-9a-f]{64}$/

/** SHA-256 of `token`, in lower-case hex. */
export function hashServiceToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex')
}

/**
 * A new random token (32 bytes, base64url) and its hash.
 *
 * Hand the token to the calling service once and keep only the hash in this app's config:
 * nothing can show the token again.
 */
export function createServiceToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString('base64url')
  return { token, hash: hashServiceToken(token) }
}

interface ConfiguredToken {
  name: string
  digest: Buffer
}

export interface ServiceRegistry {
  /** The service whose token this is, or `null`. Compares against every hash, in constant time. */
  match(token: string): string | null
  scopesOf(name: string): ReadonlySet<string> | undefined
}

/** Validates the configured tokens and indexes them; throws `AccessConfigError` on any mistake. */
export function serviceRegistry(tokens: readonly ServiceToken[]): ServiceRegistry {
  const configured: ConfiguredToken[] = []
  const scopesByName = new Map<string, ReadonlySet<string>>()
  const seenHashes = new Set<string>()

  for (const entry of tokens) {
    if (!SERVICE_NAME.test(entry.name)) {
      throw new AccessConfigError(
        'invalid_service_name',
        `Service name "${entry.name}" must match ${String(SERVICE_NAME)}`,
      )
    }
    const hash = entry.hash.toLowerCase()
    if (!SHA256_HEX.test(hash)) {
      throw new AccessConfigError(
        'invalid_service_token_hash',
        `Service "${entry.name}": hash must be the SHA-256 of the token in hex (64 characters)`,
      )
    }
    if (seenHashes.has(hash)) {
      throw new AccessConfigError(
        'duplicate_service_token',
        `Service "${entry.name}": the same token hash is configured twice`,
      )
    }
    seenHashes.add(hash)
    if (entry.scopes.length === 0 || entry.scopes.some((s) => typeof s !== 'string' || s === '')) {
      throw new AccessConfigError(
        'invalid_service_scopes',
        `Service "${entry.name}" needs at least one non-empty scope`,
      )
    }
    const scopes = new Set(entry.scopes)
    const known = scopesByName.get(entry.name)
    if (known) {
      if (configured.filter((t) => t.name === entry.name).length >= MAX_TOKENS_PER_SERVICE) {
        throw new AccessConfigError(
          'too_many_service_tokens',
          `Service "${entry.name}" has more than ${MAX_TOKENS_PER_SERVICE} active tokens; ` +
            'remove the oldest once the caller uses the new one',
        )
      }
      if (known.size !== scopes.size || [...scopes].some((s) => !known.has(s))) {
        throw new AccessConfigError(
          'service_scopes_differ',
          `Service "${entry.name}": both tokens of a rotation must carry the same scopes`,
        )
      }
    } else {
      scopesByName.set(entry.name, scopes)
    }
    configured.push({ name: entry.name, digest: Buffer.from(hash, 'hex') })
  }

  return {
    match(token) {
      const digest = Buffer.from(hashServiceToken(token), 'hex')
      let matched: string | null = null
      // Every hash is compared, with no early exit, so the time taken does not reveal which
      // configured token (if any) was hit.
      for (const candidate of configured) {
        if (timingSafeEqual(digest, candidate.digest) && matched === null) matched = candidate.name
      }
      return token.length >= MIN_TOKEN_LENGTH ? matched : null
    },
    scopesOf: (name) => scopesByName.get(name),
  }
}

/** The token in an `Authorization: Bearer <token>` header value, or `null`. */
export function bearerToken(authorization: string | null | undefined): string | null {
  if (!authorization) return null
  const match = /^Bearer[ ]+(\S+)\s*$/i.exec(authorization)
  return match ? match[1]! : null
}

/**
 * Whether `given` equals `expected`, for one machine token kept in plain text (an env var).
 *
 * Both sides are hashed first so the comparison runs on equal-length digests in constant time.
 * An `expected` shorter than 32 characters, or absent, never matches.
 */
export function bearerMatches(given: string, expected: string | undefined): boolean {
  const a = createHash('sha256').update(given, 'utf8').digest()
  const b = createHash('sha256')
    .update(expected ?? '', 'utf8')
    .digest()
  const equal = timingSafeEqual(a, b)
  return equal && expected !== undefined && expected.length >= MIN_TOKEN_LENGTH
}
