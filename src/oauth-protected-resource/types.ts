/**
 * Options for {@link unauthorizedResponse}.
 *
 * @category Types
 */
export interface UnauthorizedResponseOptions {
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
  /**
   * Scopes this resource understands, written as `scopes_supported`
   * (RFC 9728 §2). Clients such as MCP clients read it to choose the scopes
   * to request when a challenge names none. Omitted when unset.
   */
  scopesSupported?: string[]
  /**
   * URL of human-readable documentation for developers, written as
   * `resource_documentation` (RFC 9728 §2). Omitted when unset.
   */
  resourceDocumentation?: string
  /**
   * Further RFC 9728 metadata fields, written as given (for example
   * `resource_name` or `resource_policy_uri`). The fields this function
   * computes (`resource`, `authorization_servers`,
   * `bearer_methods_supported`, `scopes_supported`,
   * `resource_documentation`) take precedence over keys of the same name.
   */
  metadata?: Record<string, unknown>
}
