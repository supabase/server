/**
 * Options for {@link unauthorizedResponse}.
 *
 * @category Types
 */
export interface UnauthorizedResponseOptions {
  /** Absolute URL override for the resource metadata endpoint. */
  resourceMetadataUrl?: string
  /**
   * RFC 6750 §3.1 error code, written as the `error` auth-param, for example
   * `'invalid_token'`. Omitted when unset.
   */
  error?: string
  /**
   * Human-readable explanation, written as the `error_description`
   * auth-param. Omitted when unset.
   */
  errorDescription?: string
  /**
   * Scopes the client should request, written as the space-delimited `scope`
   * auth-param (RFC 6750 §3). An array is joined with spaces. Omitted when
   * unset or empty.
   */
  scope?: string | readonly string[]
}

/**
 * Options for {@link insufficientScopeResponse}.
 *
 * @category Types
 */
export interface InsufficientScopeResponseOptions {
  /**
   * Scopes the request needs, written as the space-delimited `scope`
   * auth-param (RFC 6750 §3). An array is joined with spaces.
   */
  scope: string | readonly string[]
  /**
   * Human-readable explanation, written as the `error_description`
   * auth-param. Omitted when unset.
   */
  errorDescription?: string
  /** Absolute URL override for the resource metadata endpoint. */
  resourceMetadataUrl?: string
}

/**
 * Options for {@link resourceMetadataResponse}.
 *
 * @category Types
 */
export interface ResourceMetadataOptions {
  /** Override the resource URI. */
  resource?: string
  /** Override the authorization servers list. */
  authorizationServers?: string[]
}
