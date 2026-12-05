/**
 * The verification primitives from `@supabase/server/core` without the client
 * factories.
 *
 * `@supabase/server/core` also exports `createContextClient` and
 * `createAdminClient`, which import `@supabase/supabase-js`, so loading it in
 * Node loads all of supabase-js even when only `verifyAuth` is called. This
 * entry point loads only the verification code and `jose`. Import from here
 * when a route only needs to check the caller.
 *
 * @example
 * ```ts
 * import { verifyAuth } from '@supabase/server/core/verify'
 *
 * const { data: auth, error } = await verifyAuth(request, { auth: 'user' })
 * if (error) return Response.json({ message: error.message }, { status: error.status })
 * ```
 *
 * @module
 * @packageDocumentation
 */

export { resolveEnv } from '../resolve-env.js'
export { extractCredentials } from '../extract-credentials.js'
export { verifyCredentials } from '../verify-credentials.js'
export type { VerifyCredentialsOptions } from '../verify-credentials.js'
export { verifyAuth } from '../verify-auth.js'
export type { VerifyAuthOptions } from '../verify-auth.js'
