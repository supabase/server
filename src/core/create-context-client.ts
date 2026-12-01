import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import {
  Errors,
  MissingDefaultPublishableKeyError,
  MissingPublishableKeyError,
} from '../errors.js'
import type { CreateContextClientOptions, UntypedDatabase } from '../types.js'
import { buildClientInfo } from './client-info.js'
import { resolveEnvFields } from './resolve-env.js'

/**
 * Creates a Supabase client scoped to the caller's context.
 *
 * Configured with a publishable key and (optionally) the caller's JWT,
 * so Row-Level Security policies apply. Stateless — one client per request.
 *
 * ## Which key is used
 *
 * With `auth.keyName` set, that named key from `SUPABASE_PUBLISHABLE_KEYS` is
 * used — and it throws if the key doesn't exist. With `keyName` omitted, the
 * `default` key is used, falling back to the first key in the set when no
 * `default` exists.
 *
 * Note this differs from the `"publishable"` auth mode, which matches the
 * `default` key only and never falls back — see {@link index.AuthModeWithKey}.
 *
 * @throws {@link index.EnvError} If `SUPABASE_URL` is missing or the specified publishable key is not found.
 *
 * @example With verified auth
 * ```ts
 * const { data: auth } = await verifyAuth(request, { auth: 'user' })
 * const supabase = createContextClient({
 *   auth: { token: auth.token, keyName: auth.keyName },
 * })
 * const { data } = await supabase.rpc('get_my_items')
 * ```
 *
 * @category Primitives
 */
export function createContextClient<Database = UntypedDatabase>(
  options?: CreateContextClientOptions,
): SupabaseClient<Database> {
  const { data: resolved, error } = resolveEnvFields(options?.env, [
    'publishableKeys',
  ])
  if (error) throw error

  const token = options?.auth?.token
  const keyName = options?.auth?.keyName
  const supabaseOptions = options?.supabaseOptions

  const name = keyName ?? 'default'
  const keys = resolved.publishableKeys
  const anonKey =
    keys[name] ?? (keyName == null ? Object.values(keys)[0] : undefined)
  if (!anonKey) {
    const configuredKeyNames = Object.keys(keys)
    throw name === 'default'
      ? Errors[MissingDefaultPublishableKeyError](configuredKeyNames)
      : Errors[MissingPublishableKeyError](name, configuredKeyNames)
  }

  // Sanitize auth headers — only verified credentials control Authorization and apikey.
  const safeHeaders = { ...supabaseOptions?.global?.headers }
  delete safeHeaders.Authorization
  delete safeHeaders.apikey

  // supabaseOptions uses `string` for schema; createClient<Database> expects a narrower type.
  return createClient<Database>(resolved.url, anonKey, {
    ...supabaseOptions,
    // Stripped — token injection is managed via the Authorization header from verified credentials.
    accessToken: undefined,
    global: {
      ...supabaseOptions?.global,
      clientInfo: buildClientInfo(supabaseOptions),
      headers: {
        ...safeHeaders,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    },
    auth: {
      ...supabaseOptions?.auth,
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  } as Parameters<typeof createClient<Database>>[2])
}
