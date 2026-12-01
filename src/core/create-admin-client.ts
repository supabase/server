import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import {
  Errors,
  MissingDefaultSecretKeyError,
  MissingSecretKeyError,
} from '../errors.js'
import type { CreateAdminClientOptions, UntypedDatabase } from '../types.js'
import { buildClientInfo } from './client-info.js'
import { resolveEnvFields } from './resolve-env.js'

/**
 * Creates an admin Supabase client that bypasses Row-Level Security.
 *
 * Uses a secret key for authentication, giving full access to all data.
 * Stateless — one client per request.
 *
 * ## Which key is used
 *
 * With `auth.keyName` set, that named key from `SUPABASE_SECRET_KEYS` is used —
 * and it throws if the key doesn't exist. With `keyName` omitted, the `default`
 * key is used, falling back to the first key in the set when no `default` exists.
 *
 * Note this differs from the `"secret"` auth mode, which matches the `default`
 * key only and never falls back — see {@link index.AuthModeWithKey}.
 *
 * @throws {@link index.EnvError} If `SUPABASE_URL` is missing or the specified secret key is not found.
 *
 * @example Basic usage
 * ```ts
 * // Uses the `default` secret key (or the first key if no `default` exists)
 * const supabaseAdmin = createAdminClient()
 * const { data } = await supabaseAdmin.from('audit_log').insert({ action: 'user_login' })
 * ```
 *
 * @example Specific named key
 * ```ts
 * const supabaseAdmin = createAdminClient({ auth: { keyName: 'internal' } })
 * ```
 *
 * @category Primitives
 */
export function createAdminClient<Database = UntypedDatabase>(
  options?: CreateAdminClientOptions,
): SupabaseClient<Database> {
  const { data: resolved, error } = resolveEnvFields(options?.env, [
    'secretKeys',
  ])
  if (error) throw error

  const keyName = options?.auth?.keyName
  const supabaseOptions = options?.supabaseOptions

  const name = keyName ?? 'default'
  const keys = resolved.secretKeys
  const secretKey =
    keys[name] ?? (keyName == null ? Object.values(keys)[0] : undefined)
  if (!secretKey) {
    const configuredKeyNames = Object.keys(keys)
    throw name === 'default'
      ? Errors[MissingDefaultSecretKeyError](configuredKeyNames)
      : Errors[MissingSecretKeyError](name, configuredKeyNames)
  }

  // Sanitize auth headers — only the service-role key controls Authorization and apikey.
  const safeHeaders = { ...supabaseOptions?.global?.headers }
  delete safeHeaders.Authorization
  delete safeHeaders.apikey

  // supabaseOptions uses `string` for schema; createClient<Database> expects a narrower type.
  return createClient<Database>(resolved.url, secretKey, {
    ...supabaseOptions,
    // Stripped — token injection is managed via the service-role key.
    accessToken: undefined,
    global: {
      ...supabaseOptions?.global,
      clientInfo: buildClientInfo(supabaseOptions),
      headers: safeHeaders,
    },
    auth: {
      ...supabaseOptions?.auth,
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  } as Parameters<typeof createClient<Database>>[2])
}
