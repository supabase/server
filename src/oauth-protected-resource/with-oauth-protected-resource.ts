import { defineMiddleware } from '@supabase/middleware'
import type { Middleware } from '@supabase/middleware'

import {
  constructionFailureResponse,
  isConstructionFailure,
} from '../core/parts/construction-failure.js'
import { tagPreAuth } from '../core/pre-auth.js'
import { ErrorCodeHeader } from '../errors.js'
import type { ShortCircuitConfig } from '../types.js'
import { resourceMetadataResponse } from './responses.js'
import {
  getAuthUrl,
  getResourceMetadataUrl,
  getResourceUrl,
  trimTrailingSlash,
} from './url.js'
import type { UrlOption } from './url.js'

/** Prefix of the RFC 9728 §3.1 well-known metadata path, with its separator. */
const WELL_KNOWN_PREFIX = '/.well-known/oauth-protected-resource/'

/**
 * Shape contributed at `ctx.oauthProtectedResource`.
 */
export interface OAuthProtectedResourceContribution {
  /** Absolute URL of this resource's OAuth Protected Resource Metadata document (RFC 9728). */
  resourceMetadataUrl: string
}

/**
 * Configuration for {@link withOAuthProtectedResource}.
 *
 * Both options accept a fixed string or a function of the request. Both default
 * to values derived from the request as it arrives through the Supabase Edge
 * Functions proxy, so no configuration is needed there.
 *
 * @category Types
 */
export interface OAuthProtectedResourceConfig extends ShortCircuitConfig {
  /**
   * The resource identifier to advertise — this endpoint's externally-visible
   * URL, which RFC 9728 §3.3 requires to equal the URL the client called.
   *
   * Defaults to the Edge Functions derivation. Required on any other backend,
   * usually from the request — `(req) => new URL(req.url).origin + '/api/mcp'`.
   * Unset there, every request other than the metadata route's `OPTIONS`
   * preflight is answered with a `500` and code `MISSING_RESOURCE_SERVER`.
   */
  resourceServer?: UrlOption
  /**
   * The OAuth 2.1 authorization server to advertise, as an issuer identifier.
   *
   * Defaults to the project's Supabase Auth on Edge Functions. Elsewhere it
   * falls back to `SUPABASE_PUBLIC_URL`, then `SUPABASE_URL`, each with
   * `/auth/v1` appended; with neither set, the metadata route is answered with
   * a `500` and code `MISSING_AUTHORIZATION_SERVER`. Pass
   * {@link fromSupabaseUrl} for a specific project, or any other issuer
   * directly.
   */
  authorizationServer?: UrlOption
}

/**
 * Wraps a request handler with OAuth 2.1 Protected Resource
 * behavior (RFC 9728).
 *
 * - Serves OAuth Protected Resource Metadata at `GET {resource}/oauth-protected-resource`
 *   (with permissive CORS, including the `OPTIONS` preflight, so browser-based clients can read it)
 * - Also serves it at the RFC 9728 §3.1 well-known path,
 *   `GET /.well-known/oauth-protected-resource{resource path}`, when that path
 *   names the configured resource and the host routes it here
 * - Enriches a `401` from the inner handler with `WWW-Authenticate: Bearer resource_metadata="..."`,
 *   unless the handler already set a `WWW-Authenticate` header (its value wins)
 * - Passes any other path through to the inner handler unchanged (composition,
 *   not routing, decides what happens to it)
 * - Answers a default URL it cannot derive with the JSON error response
 *   `withSupabase` returns for its own configuration failures (`500`,
 *   `x-supabase-server-error`); a throw from a configured `resourceServer` or
 *   `authorizationServer` function is the caller's and propagates
 *
 * The metadata route is matched on the path *suffix*, so **any** `GET` or
 * `OPTIONS` ending in `/oauth-protected-resource` is answered here and never
 * reaches the inner handler, at any depth. Other methods pass through.
 *
 * Zero-config on Supabase Edge Functions. Elsewhere
 * {@link OAuthProtectedResourceConfig.resourceServer} is required and
 * {@link OAuthProtectedResourceConfig.authorizationServer} falls back to
 * `SUPABASE_URL`; one that cannot be resolved is reported as
 * `MISSING_RESOURCE_SERVER` / `MISSING_AUTHORIZATION_SERVER`.
 *
 * Contributes `ctx.oauthProtectedResource` (the resolved metadata URL) to the
 * downstream context. Nested under `withSupabase`, the key is typed on the
 * handler's `ctx` when the outermost call is anchored with
 * `satisfies FetchHandler` — see `withSupabase`'s type note. Placed directly
 * after `withSupabase` with an auth mode that requires credentials, the
 * composition is refused when the stack is built, since the gate would
 * answer discovery and preflight before this middleware runs.
 *
 * @category Middleware
 *
 * @example Supabase Edge Functions — zero config
 * ```ts
 * import { withOAuthProtectedResource, withSupabase } from '@supabase/server'
 *
 * Deno.serve(
 *   withOAuthProtectedResource(
 *     withSupabase({ auth: 'user' }, async (_req, { supabase }) => {
 *       const { data, error } = await supabase.from('items').select('*')
 *       if (error) throw error
 *       return Response.json(data)
 *     }),
 *   ),
 * )
 * ```
 *
 * @example Any other backend
 * ```ts
 * import { withOAuthProtectedResource, fromSupabaseUrl } from '@supabase/server'
 *
 * export default {
 *   fetch: withOAuthProtectedResource(
 *     {
 *       resourceServer: (req) => new URL(req.url).origin + '/api/mcp',
 *       authorizationServer: fromSupabaseUrl('https://abc123.supabase.co'),
 *     },
 *     handler,
 *   ),
 * }
 * ```
 *
 * @example A non-Supabase authorization server
 * ```ts
 * withOAuthProtectedResource(
 *   {
 *     resourceServer: 'https://api.example.com/mcp',
 *     authorizationServer: 'https://example.clerk.accounts.dev',
 *   },
 *   handler,
 * )
 * ```
 */
export const withOAuthProtectedResource: Middleware<
  'oauthProtectedResource',
  OAuthProtectedResourceConfig | undefined,
  Record<never, never>,
  OAuthProtectedResourceContribution
> = tagPreAuth(
  defineMiddleware<
    'oauthProtectedResource',
    OAuthProtectedResourceConfig | undefined,
    Record<never, never>,
    OAuthProtectedResourceContribution
  >({
    key: 'oauthProtectedResource',
    run: (config) =>
      async function* (req) {
        const url = new URL(req.url)
        // The metadata document lives at `{resource}/oauth-protected-resource`.
        // Matching on the suffix keeps this working wherever the endpoint is
        // mounted, without assuming the Edge Functions path convention.
        const isMetadataRoute = url.pathname.endsWith(
          '/oauth-protected-resource',
        )
        // RFC 9728 §3.1 also places the document at the host root, with the
        // resource path appended: `/.well-known/oauth-protected-resource/api/mcp`
        // for `https://host/api/mcp`. Clients may probe it before they have
        // seen a challenge. It is answered only when that path names the
        // configured resource (§3.3); any other path passes through.
        const wellKnownResourcePath = url.pathname.startsWith(WELL_KNOWN_PREFIX)
          ? url.pathname.slice(WELL_KNOWN_PREFIX.length - 1)
          : undefined
        const isWellKnownRoute = wellKnownResourcePath !== undefined

        // CORS preflight for the metadata route — browser-based clients fetch the
        // discovery document cross-origin.
        if ((isMetadataRoute || isWellKnownRoute) && req.method === 'OPTIONS') {
          return new Response(null, {
            status: 204,
            headers: {
              'Access-Control-Allow-Origin': '*',
              'Access-Control-Allow-Methods': 'GET, OPTIONS',
              'Access-Control-Allow-Headers':
                'content-type, mcp-protocol-version',
            },
          })
        }

        // Every advertised URL is resolved here, ahead of the yield. A default
        // the library cannot derive is a deployment misconfiguration and is
        // answered as the JSON error response, the same mapping `withSupabase`'s
        // construction boundary applies. A throw from a configured
        // `resourceServer` / `authorizationServer` function carries no
        // construction mark and propagates as the caller's own.
        let resourceMetadataUrl: string
        try {
          // RFC 9728 §3.1 — the well-known form, for the configured resource only
          if (isWellKnownRoute && req.method === 'GET') {
            const resource = getResourceUrl(req, config?.resourceServer)
            if (
              trimTrailingSlash(new URL(resource).pathname) ===
              trimTrailingSlash(wellKnownResourcePath)
            ) {
              return resourceMetadataResponse(req, {
                resource,
                authorizationServers: [
                  getAuthUrl(req, config?.authorizationServer),
                ],
              })
            }
          }
          // RFC 9728 — OAuth Protected Resource Metadata
          if (isMetadataRoute && req.method === 'GET') {
            return resourceMetadataResponse(req, {
              resource: getResourceUrl(req, config?.resourceServer),
              authorizationServers: [
                getAuthUrl(req, config?.authorizationServer),
              ],
            })
          }
          resourceMetadataUrl = getResourceMetadataUrl(
            req,
            config?.resourceServer,
          )
        } catch (error) {
          if (isConstructionFailure(error, 'oauthProtectedResource')) {
            const response = constructionFailureResponse(error, config?.errors)
            // The metadata document is public discovery data that browsers
            // fetch cross-origin, and its 200 and 204 carry `*`. Its 500 does
            // too, so a browser reads the failure the same way it reads the
            // document. Every other route keeps the host's own CORS policy.
            if (isMetadataRoute || isWellKnownRoute) {
              response.headers.set('Access-Control-Allow-Origin', '*')
              response.headers.set(
                'Access-Control-Expose-Headers',
                ErrorCodeHeader,
              )
            }
            return response
          }
          throw error
        }

        const response = yield {
          oauthProtectedResource: { resourceMetadataUrl },
        }

        // Enrich a 401 with WWW-Authenticate so clients can discover the auth
        // server — unless the handler already set one (its value wins, e.g. an
        // RFC 6750 error or a custom resource_metadata override).
        if (
          response.status === 401 &&
          !response.headers.has('WWW-Authenticate')
        ) {
          const challenge = `Bearer resource_metadata="${resourceMetadataUrl}"`
          try {
            response.headers.set('WWW-Authenticate', challenge)
            return response
          } catch {
            // Headers on a fetch()-proxied response carry the immutable guard,
            // so enrichment falls back to a copy. A copy cannot carry `.url` or
            // `.redirected` and cannot reuse a consumed body stream, which is
            // why in-place mutation is the primary path.
            const headers = new Headers(response.headers)
            headers.set('WWW-Authenticate', challenge)
            return new Response(
              response.bodyUsed || response.body?.locked ? null : response.body,
              {
                status: response.status,
                statusText: response.statusText,
                headers,
              },
            )
          }
        }

        return response
      },
  }),
  'withOAuthProtectedResource',
)
