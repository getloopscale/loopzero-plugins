// loopzero-auth-access: who may sign in to a LoopZero app, and what they may reach.

export {
  defineAccess,
  type Access,
  type AccessOptions,
  type AccessSession,
  type MemberDirectory,
  type OwnerList,
  type RefusedSignIn,
} from './access.js'
export { signInCallback, type SignInCallbackOptions } from './callback.js'
export {
  AccessConfigError,
  AccessRefusedError,
  type AccessConfigErrorCode,
  type AccessRefusal,
} from './errors.js'
export type { AccessProfile, SignInIdentity } from './identity.js'
export {
  bearerMatches,
  createServiceToken,
  hashServiceToken,
  MIN_TOKEN_LENGTH,
  type ServiceToken,
} from './service-tokens.js'
