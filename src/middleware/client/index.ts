import { defineMiddleware } from '@supabase/middleware'
import type { Entry } from '@supabase/middleware'
import type { SupabaseClient } from '@supabase/supabase-js'

import {
  detectMiddlewareTags,
  withMiddlewareTags,
} from '../../core/client-info.js'
import { createContextClient } from '../../core/create-context-client.js'
import { lazyClient } from '../../core/lazy-client.js'
import { extractCredentials } from '../../core/extract-credentials.js'
import { readUpstreamAuth } from '../../core/read-upstream-auth.js'
import { CreateSupabaseClientError, EnvError, Errors } from '../../errors.js'
import { markConstructionFailure } from '../../core/parts/construction-failure.js'
import type {
  CreateContextClientOptions,
  UntypedDatabase,
} from '../../types.js'

/**
 * Configuration for {@link withSupabaseClient} — the same
 * environment and client options `createContextClient` accepts, minus the
 * per-request auth identity (which is read from the request and the upstream
 * context).
 *
 * @category Middleware
 */
export type WithSupabaseClientConfig = Omit<CreateContextClientOptions, 'auth'>

const base = defineMiddleware<
  'supabase',
  WithSupabaseClientConfig | void,
  Record<never, never>,
  SupabaseClient
>({
  key: 'supabase',
  run: (config) => async (req, ctx) => {
    const upstream = readUpstreamAuth(ctx)
    const { token: bearer } = extractCredentials(req)
    // `sb_*` secrets ride the Authorization header alongside the apikey
    // header — never attach them as a user token.
    const rawToken = bearer && !bearer.startsWith('sb_') ? bearer : undefined
    // Under `withSupabase`, mirror verified auth exactly: the bearer token is
    // attached only when it was verified (`user` mode), and the publishable
    // key is the one the request matched. Standalone, attach the raw bearer —
    // PostgREST verifies it — and use the default publishable key.
    const token =
      upstream.authMode === undefined || upstream.authMode === 'user'
        ? rawToken
        : undefined
    const keyName =
      upstream.authMode === 'publishable' ? upstream.authKeyName : undefined

    // Capture upstream tags before downstream middleware changes ctx.
    const tags = detectMiddlewareTags(ctx)

    // Constructed on the first interaction and memoized for the request, like
    // ctx.supabaseAdmin. A handler that never touches ctx.supabase pays
    // nothing for it. A construction failure keeps its `supabase` mark, so
    // under `withSupabase` it still becomes the JSON 500 response.
    const supabase = lazyClient<SupabaseClient>(() => {
      try {
        return createContextClient({
          auth: { token, keyName },
          env: config?.env,
          supabaseOptions: withMiddlewareTags(config?.supabaseOptions, tags),
        })
      } catch (e) {
        throw markConstructionFailure(
          e instanceof EnvError
            ? e
            : Errors[CreateSupabaseClientError]({ cause: e }),
          'supabase',
        )
      }
    })
    return { supabase }
  },
})

/**
 * Contributes `ctx.supabase` — a Supabase client scoped to the
 * caller's identity, so Row-Level Security policies apply. This is the same
 * middleware `withSupabase` composes internally to build its context.
 *
 * Standalone, the caller's Bearer token (when present) is attached unverified —
 * PostgREST verifies it on every query. Compose {@link middleware/claims!withClaims}
 * upstream when the pipeline itself needs verified claims.
 *
 * The client is constructed on the first interaction with `ctx.supabase` and
 * memoized for the request. A handler that never uses it does not pay for it
 * and requires no publishable key.
 *
 * @throws {@link index.EnvError} When `SUPABASE_URL` or the publishable key is
 * missing. It is thrown at the first interaction with `ctx.supabase`. Composing
 * wrappers (like `withSupabase`) map an error that escapes the handler to a
 * 500 response; standalone pipelines see it as a thrown error.
 *
 * @example Standalone pipeline
 * ```ts
 * import { pipeline } from '@supabase/middleware'
 * import { withSupabaseClient } from '@supabase/server/middleware/client'
 *
 * export default {
 *   fetch: pipeline([withSupabaseClient()], async (req, ctx) => {
 *     const { data } = await ctx.supabase.from('posts').select('id, title')
 *     return Response.json(data)
 *   }),
 * }
 * ```
 *
 * @category Middleware
 */
export function withSupabaseClient<Database = UntypedDatabase>(
  config?: WithSupabaseClientConfig,
): Entry<{ supabase: SupabaseClient<Database> }> {
  return base(config) as unknown as Entry<{
    supabase: SupabaseClient<Database>
  }>
}
