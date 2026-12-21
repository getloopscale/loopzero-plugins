export {
  defineJwtAuth,
  defaultClaimsMapping,
  type BearerSource,
  type JwtAlgorithm,
  type JwtAuth,
  type JwtAuthOptions,
  type JwtClaimsMapping,
  type JwtRejection,
  type JwtRoutePolicy,
  type JwtSubject,
} from './verifier.js'
export { auth0, betterAuth, clerk, cognito, firebase, okta, supabase, workos } from './presets.js'
export {
  JwksUnavailableError,
  JwtConfigError,
  JwtRejectedError,
  type JwtConfigErrorCode,
  type JwtRejectReason,
} from './errors.js'
