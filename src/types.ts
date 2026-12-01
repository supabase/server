import type {
  SupabaseClient,
  SupabaseClientOptions,
} from '@supabase/supabase-js'
import type { JSONWebKeySet } from 'jose'

/** @category Types */
export type { JSONWebKeySet }

/**
 * Authentication mode that determines what credentials a request must provide.
 *
 * - `"none"` — No credentials required. Every request is accepted.
 * - `"publishable"` — Requires a valid publishable key in the `apikey` header. Matches only the `default` key.
 * - `"secret"` — Requires a valid secret key in the `apikey` header (timing-safe comparison). Matches only the `default` key.
 * - `"user"` — Requires a valid JWT in the `Authorization: Bearer <token>` header.
 *
 * Bare `"publishable"` / `"secret"` resolve the `default` key from
 * `SUPABASE_PUBLISHABLE_KEYS` / `SUPABASE_SECRET_KEYS`. To target another key or
 * accept any key, see {@link AuthModeWithKey}.
 *
 * @example Single mode
 * ```ts
 * // Single mode
 * withSupabase({ auth: 'user' }, handler)
 *
 * // Multiple modes — the first match wins.
 * // A mode is tried only when its credential is present; a JWT that is
 * // present but fails verification rejects immediately rather than falling
 * // through to the next mode.
 * withSupabase({ auth: ['user', 'publishable'] }, handler)
 * ```
 *
 * @category Types
 */
export type AuthMode = 'none' | 'publishable' | 'secret' | 'user'

/**
 * @deprecated Use {@link AuthMode} instead. Will be removed in a future major release.
 * @category Types
 */
export type Allow = AuthMode

/**
 * Extended auth mode that supports targeting a specific named key.
 *
 * Use the colon syntax (`"publishable:web_app"`) to require a specific named key
 * from the `SUPABASE_PUBLISHABLE_KEYS` or `SUPABASE_SECRET_KEYS` JSON object.
 * Use `"publishable:*"` or `"secret:*"` to accept any key in the set. The bare
 * form without a colon (`"publishable"` / `"secret"`) matches only the `default` key.
 *
 * @example Named key
 * ```ts
 * // Accept only the "mobile" publishable key
 * withSupabase({ auth: 'publishable:mobile' }, handler)
 *
 * // Accept any secret key
 * withSupabase({ auth: 'secret:*' }, handler)
 *
 * // Mix named keys with other modes
 * withSupabase({ auth: ['user', 'publishable:web_app'] }, handler)
 * ```
 *
 * @category Types
 */
export type AuthModeWithKey =
  | AuthMode
  | `publishable:${string}`
  | `secret:${string}`

/**
 * @deprecated Use {@link AuthModeWithKey} instead. Will be removed in a future major release.
 * @category Types
 */
export type AllowWithKey = AuthModeWithKey

/**
 * An auth mode that requires a credential — every {@link AuthModeWithKey}
 * except `"none"`, keyed forms included.
 *
 * @category Types
 */
export type CredentialedAuthMode = Exclude<AuthModeWithKey, 'none'>

/**
 * Accepted shape of the `auth` option: one mode, or an ordered list of modes
 * tried left to right.
 *
 * `"none"` accepts every request, so it only carries meaning as the last
 * entry of a list — the modes before it are the ones that can produce an
 * identity, and anything after it is unreachable. On its own in a list
 * (`["none"]`) it says nothing that a bare `auth: 'none'` doesn't. So the
 * type accepts `"none"` alone or in final position behind at least one
 * credentialed mode, and nowhere else.
 *
 * A single mode needs no wrapping array — `"user"` and `["user"]` are the
 * same configuration, and the unwrapped form is the one the union names
 * first, so it is what shows up in editor completions.
 *
 * @example Every accepted form
 * ```ts
 * withSupabase({ auth: 'user' }, handler)              // one mode
 * withSupabase({ auth: ['secret', 'user'] }, handler)  // first match wins
 * withSupabase({ auth: ['user', 'none'] }, handler)    // optional user
 * withSupabase({ auth: 'none' }, handler)              // no credentials required
 * ```
 *
 * @category Types
 */
export type AuthConfig =
  | 'none'
  | CredentialedAuthMode
  | [CredentialedAuthMode, ...CredentialedAuthMode[]]
  | [CredentialedAuthMode, ...CredentialedAuthMode[], 'none']

/**
 * Resolved Supabase environment configuration.
 *
 * Holds the project URL, API keys, and JWKS needed by every other primitive.
 * Typically resolved automatically from environment variables by {@link core.resolveEnv},
 * but can be passed explicitly via the `env` option.
 *
 * @see {@link core.resolveEnv} for how each field maps to environment variables.
 * @category Types
 */
export interface SupabaseEnv {
  /** Supabase project URL (e.g. `"https://<ref>.supabase.co"`). Sourced from `SUPABASE_URL`. */
  url: string

  /**
   * Named publishable keys. Sourced from `SUPABASE_PUBLISHABLE_KEYS` (JSON object)
   * or `SUPABASE_PUBLISHABLE_KEY` (single key, stored as `{ default: "<value>" }`).
   */
  publishableKeys: Record<string, string>

  /**
   * Named secret keys. Sourced from `SUPABASE_SECRET_KEYS` (JSON object)
   * or `SUPABASE_SECRET_KEY` (single key, stored as `{ default: "<value>" }`).
   */
  secretKeys: Record<string, string>

  /**
   * JWKS source used for JWT verification.
   *
   * Sourced from one of (in priority order):
   * - `SUPABASE_JWKS` — inline JSON. Resolves to a `JSONWebKeySet`.
   * - `SUPABASE_JWKS_URL` — remote endpoint. Resolves to a `URL`; keys
   *   are fetched lazily and cached in memory (cooldown / max-age handled by
   *   `jose`). `https://` is always accepted; plain `http://` is accepted
   *   only for loopback hosts (`localhost`, `127.0.0.0/8`, `::1`) to support
   *   the Supabase CLI. Any other `http://` URL is rejected to prevent MITM
   *   swap-in of a forged signing key.
   *
   * `null` when no JWKS is configured (JWT verification will be unavailable).
   * Each env var is authoritative when set: a malformed value resolves to
   * `null` rather than falling through to the other variable.
   */
  jwks: JSONWebKeySet | URL | null
}

/**
 * Raw credentials extracted from an incoming HTTP request.
 *
 * Produced by {@link core.extractCredentials} from the `Authorization` and `apikey` headers.
 *
 * @see {@link core.extractCredentials}
 * @category Types
 */
export interface Credentials {
  /** Bearer token from the `Authorization: Bearer <token>` header, or `null` if absent. */
  token: string | null

  /** API key from the `apikey` header, or `null` if absent. */
  apikey: string | null
}

/**
 * Result of credential verification.
 *
 * Contains the resolved auth mode, the verified token (for `"user"` mode),
 * decoded JWT claims, and the matched key name (for `"publishable"` / `"secret"` modes).
 *
 * @see {@link core.verifyCredentials}
 * @see {@link core.verifyAuth}
 * @category Types
 */
export interface AuthResult {
  /** The auth mode that was successfully matched. */
  authMode: AuthMode

  /** The verified JWT, or `null` for non-user auth modes. */
  token: string | null

  /** Normalized user identity derived from the JWT, or `null` when no JWT is present. */
  userClaims: UserClaims | null

  /** Raw JWT payload, or `null` when no JWT is present. */
  jwtClaims: JWTClaims | null

  /** Name of the matched key (e.g. `"default"`, `"mobile"`), or `null` for `"user"` / `"none"` modes. */
  keyName?: string | null
}

/**
 * Standard JWT claims as defined by RFC 7519, extended with Supabase-specific fields.
 *
 * This is the raw JWT payload — use {@link UserClaims} for a normalized, camelCase view.
 *
 * @see https://datatracker.ietf.org/doc/html/rfc7519#section-4.1
 * @category Types
 */
export interface JWTClaims {
  /** Subject — the user's unique ID. */
  sub: string

  /** Issuer — typically your Supabase project URL. */
  iss?: string

  /** Audience — who the token is intended for. */
  aud?: string | string[]

  /** Expiration time (seconds since epoch). */
  exp?: number

  /** Issued at (seconds since epoch). */
  iat?: number

  /** Not before (seconds since epoch). */
  nbf?: number

  /** JWT ID, a unique identifier for this token. */
  jti?: string

  /** Supabase role (e.g. `"authenticated"`, `"anon"`). */
  role?: string

  /** User's email address from Supabase Auth. */
  email?: string

  /** User's phone number from Supabase Auth. */
  phone?: string

  /**
   * Authenticator assurance level of the session. `"aal2"` means the user
   * completed a second factor (MFA).
   */
  aal?: 'aal1' | 'aal2' | 'aal3'

  /** Authentication methods used for the session, oldest first. */
  amr?: AuthenticationMethodReference[]

  /** ID of the Supabase Auth session the token belongs to. */
  session_id?: string

  /** `true` when the user signed in anonymously. */
  is_anonymous?: boolean

  /**
   * ID of the OAuth client the token was issued to. Set only on tokens issued
   * by the Supabase Auth OAuth 2.1 server.
   */
  client_id?: string

  /**
   * Space-delimited scopes granted to the OAuth client. Set only on tokens
   * issued by the Supabase Auth OAuth 2.1 server.
   */
  scope?: string

  /** Application-level metadata set via Supabase Auth admin APIs. */
  app_metadata?: Record<string, unknown>

  /** User-editable metadata set via Supabase Auth. */
  user_metadata?: Record<string, unknown>

  /** Additional custom claims. */
  [key: string]: unknown
}

/**
 * One entry of the `amr` claim Supabase Auth writes into user tokens: how and
 * when the user authenticated during the session.
 *
 * @category Types
 */
export interface AuthenticationMethodReference {
  /** The method, for example `"password"`, `"otp"`, `"oauth"` or `"totp"`. */
  method: string
  /** When the method was used (seconds since epoch). */
  timestamp: number
  /** The provider for SSO and OAuth sign-ins, when Auth records one. */
  provider?: string
}

/**
 * Normalized, camelCase view of the authenticated user's identity.
 *
 * Derived from {@link JWTClaims}. For the full Supabase `User` object
 * (including email confirmation status, providers, etc.), call
 * `supabase.auth.getUser()` using the context client.
 * @category Types
 */
export interface UserClaims {
  /** User's unique ID (same as `JWTClaims.sub`). */
  id: string

  /** Supabase role (e.g. `"authenticated"`). */
  role?: string

  /** User's email address. */
  email?: string

  /** Application-level metadata (e.g. roles, permissions). */
  appMetadata?: Record<string, unknown>

  /** User-editable profile metadata (e.g. display name, avatar). */
  userMetadata?: Record<string, unknown>
}

/**
 * Configuration for {@link withSupabase} and {@link createSupabaseContext}.
 *
 * Controls which auth modes are accepted, environment overrides, and CORS behavior.
 *
 * @example Basic usage
 * ```ts
 * // Require authenticated users, auto-CORS enabled (default)
 * const config: WithSupabaseConfig = { auth: 'user' }
 *
 * // Accept users or service-to-service calls, custom CORS headers
 * const config: WithSupabaseConfig = {
 *   auth: ['user', 'secret'],
 *   cors: { 'Access-Control-Allow-Origin': 'https://myapp.com' },
 * }
 *
 * // No auth required, CORS disabled
 * const config: WithSupabaseConfig = { auth: 'none', cors: 'disabled' }
 * ```
 *
 * @category Types
 */
export interface WithSupabaseConfig extends ShortCircuitConfig {
  /**
   * Auth mode(s) to accept. Modes are tried in order — the first match wins.
   * A mode falls through only when its credential is absent; a present-but-invalid
   * JWT short-circuits the chain with `InvalidJwtError` (`INVALID_JWT`).
   *
   * `"none"` matches unconditionally, so it belongs last in a list or on its
   * own — see {@link AuthConfig}.
   *
   * @defaultValue `"user"`
   */
  auth?: AuthConfig

  /**
   * @deprecated Use {@link WithSupabaseConfig.auth} instead. The `allow` option
   * is kept for backward compatibility and will be removed in a future major release.
   * When both `auth` and `allow` are provided, `auth` takes precedence. It keeps
   * the older, looser element type so code mid-migration still compiles; `auth`
   * is where the {@link AuthConfig} ordering rule is enforced.
   */
  allow?: AuthModeWithKey | AuthModeWithKey[]
  /**
   * Accepted `aud` claim value(s) for `user` mode. When set, a token without
   * `aud` is rejected, and a token whose `aud` is an array passes when any
   * entry is accepted.
   */
  audience?: string | string[]
  /**
   * Accepted `iss` claim value(s) for `user` mode. When set, a token without
   * `iss` is rejected. Supabase Auth issues `https://<project-ref>.supabase.co/auth/v1`,
   * which `fromSupabaseUrl(url)` builds from a project URL.
   */
  issuer?: string | string[]

  /**
   * Override auto-detected environment variables. Useful for testing
   * or when running in environments without standard env var support.
   */
  env?: Partial<SupabaseEnv>

  /**
   * CORS configuration for the `withSupabase` wrapper.
   *
   * - `'default'` — uses `@supabase/supabase-js` default CORS headers.
   * - `'disabled'` — disables CORS handling entirely.
   * - `{ headers }` — custom CORS headers.
   *
   * The boolean (`true`/`false`) and bare `Record<string, string>` forms are
   * deprecated but still accepted for backward compatibility.
   *
   * @remarks Only applies to the top-level {@link withSupabase} wrapper.
   * The adapters (Hono, H3, Elysia, NestJS) handle CORS separately via each
   * framework's own middleware.
   *
   * @defaultValue `'default'`
   */
  cors?:
    | 'default'
    | 'disabled'
    | { headers: Record<string, string> }
    /** @deprecated Use `'default'` | `'disabled'` | `{ headers }` instead. */
    | boolean
    /** @deprecated Use `{ headers }` instead. */
    | Record<string, string>

  /**
   * Options forwarded to both internal `createClient()` calls.
   *
   * `accessToken` is stripped, and auth settings (`persistSession`, `autoRefreshToken`,
   * `detectSessionInUrl`) are force-overwritten to server-safe values.
   *
   * @example Custom Supabase options
   * ```ts
   * withSupabase({
   *   auth: 'user',
   *   supabaseOptions: { db: { schema: 'api' } },
   * }, handler)
   * ```
   */
  supabaseOptions?: SupabaseClientOptions<string>

  /**
   * How much of an error to include in the response body.
   *
   * @remarks Applies to the responses {@link withSupabase} produces. The error
   * object itself is always fully populated, so {@link createSupabaseContext}
   * and the framework adapters still see everything.
   *
   * @see {@link ErrorResponseConfig}
   */
  errors?: ErrorResponseConfig
}

/**
 * Controls how much of an error goes in the response body. Accepted as
 * `errors` by {@link withSupabase} and by every middleware that answers a
 * request directly: `withClaims`, `withRequiredClaims`, `withPostgresClient`,
 * `withPostgresAdminClient` and `withOAuthProtectedResource`.
 *
 * @example Trimming the response
 * ```ts
 * // Full payload: source, code, message, hint, docs, details
 * withSupabase({ auth: 'user' }, handler)
 *
 * // Trimmed: code and message only
 * withSupabase({ auth: 'user', errors: { detailed: false } }, handler)
 * ```
 *
 * @category Types
 */
export interface ErrorResponseConfig {
  /**
   * Whether to include the diagnostic fields in the response body.
   *
   * `hint` names the likely misconfiguration, `details` reports the endpoint's
   * accepted auth modes, which credential headers arrived, and the *names* of
   * configured keys, and `docs` links the relevant reference. All three are
   * aimed at whoever is building against the endpoint.
   *
   * Set to `false` to reduce the body to `code` and `message` alone. The
   * `x-supabase-server-error` header and the HTTP status are unaffected, and
   * `message` keeps its `[@supabase/server]` prefix — so the error stays
   * traceable without the `source` field.
   *
   * @remarks This is a verbosity control, not a security boundary. `code` and
   * `message` still describe the failure specifically (e.g.
   * `JWKS_NOT_CONFIGURED`). Neither level ever includes key values or token
   * payloads. To disclose nothing, format the response yourself with
   * {@link createSupabaseContext}.
   *
   * @defaultValue `true`
   */
  detailed?: boolean
}

/**
 * The option shared by every middleware that answers a request itself:
 * `withSupabase`, `withClaims`, `withRequiredClaims`, `withPostgresClient`,
 * `withPostgresAdminClient` and `withOAuthProtectedResource`. Each applies
 * `errors` to its own responses.
 *
 * @category Types
 */
export interface ShortCircuitConfig {
  /**
   * How much of an error to include in a short-circuit response body.
   *
   * @see {@link ErrorResponseConfig}
   */
  errors?: ErrorResponseConfig
}

/**
 * Auth identity for client creation functions.
 *
 * @see {@link core.verifyAuth}, {@link core.verifyCredentials}
 * @category Types
 */
export interface ClientAuth {
  /** The caller's JWT, or `null` for anonymous access. */
  token?: string | null

  /** Name of the API key to use. Falls back to `"default"`, then first available. */
  keyName?: string | null
}

/**
 * Options for {@link core.createContextClient}.
 * @category Types
 */
export interface CreateContextClientOptions {
  /** Auth identity — token and key name from the verified request. */
  auth?: ClientAuth

  /** Override auto-detected environment variables. */
  env?: Partial<SupabaseEnv>

  /** Options forwarded to `createClient()`. `accessToken` is stripped; auth settings are force-overwritten. */
  supabaseOptions?: SupabaseClientOptions<string>
}

/**
 * Options for {@link core.createAdminClient}.
 * @category Types
 */
export interface CreateAdminClientOptions {
  /** Auth identity — key name from the verified request. */
  auth?: Pick<ClientAuth, 'keyName'>

  /** Override auto-detected environment variables. */
  env?: Partial<SupabaseEnv>

  /** Options forwarded to `createClient()`. `accessToken` is stripped; auth settings are force-overwritten. */
  supabaseOptions?: SupabaseClientOptions<string>
}

/**
 * Default for the `Database` generic on every client-creating function and on
 * {@link SupabaseContext} itself — mirrors `createClient()` from
 * `@supabase/supabase-js`, so an untyped `withSupabase(...)` call type-checks
 * the same way an untyped `createClient()` does.
 * @category Types
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type UntypedDatabase = any

/**
 * The Supabase context created for each authenticated request.
 *
 * Contains pre-configured Supabase clients and the caller's identity.
 * Identical regardless of which layer or adapter produced it.
 * @category Types
 */
export interface SupabaseContext<Database = UntypedDatabase> {
  /** Supabase client scoped to the caller's identity. RLS policies apply. */
  supabase: SupabaseClient<Database>

  /** Admin Supabase client that bypasses Row-Level Security. */
  supabaseAdmin: SupabaseClient<Database>

  /** JWT-derived identity. For the full Supabase User object, call `supabase.auth.getUser()`. */
  userClaims: UserClaims | null

  /** Raw JWT payload. `null` for non-user auth modes. */
  jwtClaims: JWTClaims | null

  /** The auth mode that was used for this request. */
  authMode: AuthMode

  /**
   * The auth key name of the API key that was used for this request.
   * Omitted for `'user'` and `'none'` modes, which don't match a named key.
   */
  authKeyName?: string
}

/**
 * The auth identity a composing wrapper seeds onto the context for the client
 * entries to mirror — the subset of {@link SupabaseContext} that
 * `withSupabaseClient` and `withSupabaseAdminClient` read to pick the key a
 * verified request already matched.
 *
 * Every field is optional: the client entries are usable standalone, where no
 * upstream has run and the defaults apply. That is why these keys are absent
 * from the entries' `In` — a declared prerequisite is mandatory, and this one
 * is not.
 *
 * Inside `withSupabase`, two projection parts contribute these keys, one
 * each, ahead of the client parts; a `defineMiddleware` entry contributes
 * exactly one key.
 *
 * @internal
 */
export type UpstreamAuth = Partial<
  Pick<SupabaseContext, 'authMode' | 'authKeyName'>
>
