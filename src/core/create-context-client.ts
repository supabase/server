import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import {
  Errors,
  MissingDefaultPublishableKeyError,
  MissingPublishableKeyError,
} from '../errors.js'
import type { CreateContextClientOptions, UntypedDatabase } from '../types.js'
import { buildClientInfo } from './client-info.js'
import { resolveEnv } from './resolve-env.js'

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
 * Pass `authClient: false` when the handler never calls `client.auth`, to skip
 * building the auth client. See {@link index.CreateContextClientOptions}.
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
  const { data: resolved, error } = resolveEnv(options?.env)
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

  // With `authClient: false`, the verified token also goes in as `accessToken`,
  // so supabase-js skips building the unused auth client. The Authorization
  // header below stays: it takes precedence in supabase-js's fetch wrapper
  // and keeps the token on requests from versions without `accessToken`.
  const accessToken =
    token && options?.authClient === false
      ? () => Promise.resolve(token)
      : undefined

  // supabaseOptions uses `string` for schema; createClient<Database> expects a narrower type.
  return createClient<Database>(resolved.url, anonKey, {
    ...supabaseOptions,
    // A caller-supplied `accessToken` is stripped — token injection is managed
    // from verified credentials only.
    accessToken,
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
