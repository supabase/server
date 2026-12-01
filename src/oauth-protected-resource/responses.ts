import {
  getAuthUrl,
  getResourceMetadataUrl,
  getResourceUrl,
  percentEncodeQuotes,
} from './url.js'
import type {
  InsufficientScopeResponseOptions,
  ResourceMetadataOptions,
  UnauthorizedResponseOptions,
} from './types.js'

/**
 * An RFC 9110 quoted-string. `"` and `\` are escaped as quoted-pairs, and
 * characters outside printable ASCII are dropped, since RFC 6750 allows none
 * in `error`, `error_description` or `scope` and `Headers` rejects some.
 */
function quoted(value: string): string {
  return `"${value.replace(/[^\x20-\x7e]/g, '').replace(/["\\]/g, '\\$&')}"`
}

function scopeValue(
  scope: string | readonly string[] | undefined,
): string | undefined {
  const value = typeof scope === 'string' ? scope : scope?.join(' ')
  return value ? value : undefined
}

/** Formats auth-params as `name="value"`, skipping unset ones. */
function authParams(
  params: ReadonlyArray<readonly [string, string | undefined]>,
): string[] {
  const parts: string[] = []
  for (const [name, value] of params) {
    if (value !== undefined) parts.push(`${name}=${quoted(value)}`)
  }
  return parts
}

/**
 * `401` response with a
 * `WWW-Authenticate: Bearer resource_metadata="..."` header (RFC 9728).
 * The metadata URL defaults to the Edge Functions derivation and throws off
 * platform; pass `resourceMetadataUrl` to override for custom setups.
 *
 * `error`, `errorDescription` and `scope` add the RFC 6750 §3 auth-params of
 * the same names after `resource_metadata`. The MCP authorization spec reads
 * `scope` from this challenge to choose the scopes to request.
 *
 * @category Middleware
 */
export function unauthorizedResponse(
  req: Request,
  options?: UnauthorizedResponseOptions,
): Response {
  const metadataUrl = percentEncodeQuotes(
    options?.resourceMetadataUrl ?? getResourceMetadataUrl(req),
  )
  const params = [
    `resource_metadata="${metadataUrl}"`,
    ...authParams([
      ['error', options?.error],
      ['error_description', options?.errorDescription],
      ['scope', scopeValue(options?.scope)],
    ]),
  ]
  return new Response(JSON.stringify({ error: 'Unauthorized' }), {
    status: 401,
    headers: {
      'Content-Type': 'application/json',
      'WWW-Authenticate': `Bearer ${params.join(', ')}`,
    },
  })
}

/**
 * `403` response for a valid token that lacks a scope the request needs,
 * with `WWW-Authenticate: Bearer error="insufficient_scope", scope="...",
 * resource_metadata="..."` (RFC 6750 §3.1). MCP clients answer it with
 * step-up authorization for the listed scopes.
 *
 * The metadata URL defaults to the Edge Functions derivation and throws off
 * platform, like {@link unauthorizedResponse}; pass `resourceMetadataUrl` to
 * override for custom setups.
 *
 * @category Middleware
 *
 * @example
 * ```ts
 * if (!grantedScopes.includes('mcp:tools')) {
 *   return insufficientScopeResponse(req, { scope: ['mcp:tools'] })
 * }
 * ```
 */
export function insufficientScopeResponse(
  req: Request,
  options: InsufficientScopeResponseOptions,
): Response {
  const metadataUrl = percentEncodeQuotes(
    options.resourceMetadataUrl ?? getResourceMetadataUrl(req),
  )
  const params = [
    ...authParams([
      ['error', 'insufficient_scope'],
      ['error_description', options.errorDescription],
      ['scope', scopeValue(options.scope)],
    ]),
    `resource_metadata="${metadataUrl}"`,
  ]
  return new Response(JSON.stringify({ error: 'Forbidden' }), {
    status: 403,
    headers: {
      'Content-Type': 'application/json',
      'WWW-Authenticate': `Bearer ${params.join(', ')}`,
    },
  })
}

/**
 * RFC 9728 OAuth Protected Resource Metadata response.
 * Advertises the authorization server, resource URI, and bearer methods supported.
 * URLs default to the Edge Functions derivation and throw off platform; pass
 * `resource` / `authorizationServers` to override.
 *
 * @category Middleware
 */
export function resourceMetadataResponse(
  req: Request,
  options?: ResourceMetadataOptions,
): Response {
  const resource = options?.resource ?? getResourceUrl(req)
  const authorizationServers = options?.authorizationServers ?? [
    getAuthUrl(req),
  ]

  return new Response(
    JSON.stringify({
      resource,
      authorization_servers: authorizationServers,
      bearer_methods_supported: ['header'],
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        // Public discovery document — browser clients read it cross-origin.
        'Access-Control-Allow-Origin': '*',
      },
    },
  )
}
