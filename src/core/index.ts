/**
 * Composable primitives for constructing a {@link index.SupabaseContext}.
 * @module
 * @packageDocumentation
 */

export { resolveEnv } from './resolve-env.js'
export { extractCredentials } from './extract-credentials.js'
export { verifyCredentials } from './verify-credentials.js'
export type { VerifyCredentialsOptions } from './verify-credentials.js'
export { verifyAuth } from './verify-auth.js'
export type { VerifyAuthOptions } from './verify-auth.js'
export type { JwksKeyResolver, JwksResolver } from './verify-user-jwt.js'
export { createContextClient } from './create-context-client.js'
export { createAdminClient } from './create-admin-client.js'

export type {
  ClientAuth,
  CreateAdminClientOptions,
  CreateContextClientOptions,
} from '../types.js'
