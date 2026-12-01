import type { JSONWebKeySet } from 'jose'

import {
  EnvError,
  EnvGenericError,
  Errors,
  MissingSupabaseURLError,
} from '../errors.js'
import type { SupabaseEnv, SupabaseEnvOverrides } from '../types.js'

/**
 * The environment variables this package reads.
 * @internal
 */
type EnvVarName =
  | 'SUPABASE_URL'
  | 'SUPABASE_PUBLIC_URL'
  | 'SUPABASE_PUBLISHABLE_KEY'
  | 'SUPABASE_PUBLISHABLE_KEYS'
  | 'SUPABASE_SECRET_KEY'
  | 'SUPABASE_SECRET_KEYS'
  | 'SUPABASE_JWKS'
  | 'SUPABASE_JWKS_URL'

/**
 * Reads one of the known variables from `process.env` by its literal name.
 *
 * Each read is a static member access (`process.env.SUPABASE_URL`), never a
 * computed one (`process.env[name]`). Bundlers that track environment reads,
 * such as Next.js for durable `"use cache"` entries, can then list exactly
 * which variables this module depends on. A computed read makes them assume
 * the module could read any variable.
 *
 * @internal
 */
function getProcessEnvVar(name: EnvVarName): string | undefined {
  if (typeof process === 'undefined' || !process.env) return undefined
  switch (name) {
    case 'SUPABASE_URL':
      return process.env.SUPABASE_URL
    case 'SUPABASE_PUBLIC_URL':
      return process.env.SUPABASE_PUBLIC_URL
    case 'SUPABASE_PUBLISHABLE_KEY':
      return process.env.SUPABASE_PUBLISHABLE_KEY
    case 'SUPABASE_PUBLISHABLE_KEYS':
      return process.env.SUPABASE_PUBLISHABLE_KEYS
    case 'SUPABASE_SECRET_KEY':
      return process.env.SUPABASE_SECRET_KEY
    case 'SUPABASE_SECRET_KEYS':
      return process.env.SUPABASE_SECRET_KEYS
    case 'SUPABASE_JWKS':
      return process.env.SUPABASE_JWKS
    case 'SUPABASE_JWKS_URL':
      return process.env.SUPABASE_JWKS_URL
    default: {
      const unknown: never = name
      return unknown
    }
  }
}

/**
 * Reads an environment variable from the current runtime (Deno, Node.js, or Bun).
 * Cloudflare Workers require node-compat or passing values via `overrides`.
 * @internal
 */
function getEnvVar(name: EnvVarName): string | undefined {
  // Deno runtime
  if (typeof Deno !== 'undefined' && Deno.env?.get) {
    return Deno.env.get(name)
  }
  // Node.js / Workers / Bun
  return getProcessEnvVar(name)
}

/**
 * Reads one of the known variables. @internal
 */
type EnvReader = (name: EnvVarName) => string | undefined

/**
 * Builds the reader for `overrides.prefix` and `overrides.source`. Without
 * either, variables come from the runtime by their literal names. With a
 * prefix, only the prefixed names are read (`DB1_SUPABASE_URL` for `DB1`),
 * from `source` or, on Deno, from `Deno.env`. The plain names are not used as
 * a fallback, so a prefixed project never picks up another project's keys.
 *
 * Returns `null` when a prefix is set but there is nothing to read the
 * prefixed names from: the package never reads `process.env` by a computed
 * name, so on Node.js and Bun the caller passes `source`.
 *
 * @internal
 */
function createEnvReader(overrides?: SupabaseEnvOverrides): EnvReader | null {
  const source = overrides?.source
  const prefix = overrides?.prefix
  if (prefix === undefined) {
    return source ? (name) => source[name] : getEnvVar
  }
  const key = (name: EnvVarName) => `${prefix}_${name}`
  if (source) return (name) => source[key(name)]
  if (typeof Deno !== 'undefined' && Deno.env?.get) {
    const get = Deno.env.get.bind(Deno.env)
    return (name) => get(key(name))
  }
  return null
}

/**
 * Parses a JSON string into a `Record<string, string>` key map.
 * Returns an empty object if the input is missing, malformed, or not a plain object.
 * @internal
 */
function parseKeys(raw: string | undefined): Record<string, string> {
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw)
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      return {}
    }
    return parsed as Record<string, string>
  } catch {
    return {}
  }
}

/**
 * Resolves API keys from environment variables. Checks the plural form first
 * (`SUPABASE_PUBLISHABLE_KEYS` as JSON), then falls back to the singular form
 * (`SUPABASE_PUBLISHABLE_KEY` stored as `{ default: "<value>" }`).
 * @internal
 */
function resolveKeys(
  singularVar: EnvVarName,
  pluralVar: EnvVarName,
  read: EnvReader = getEnvVar,
): Record<string, string> {
  const plural = read(pluralVar)
  if (plural) return parseKeys(plural)
  const singular = read(singularVar)
  if (singular) return { default: singular }
  return {}
}

/**
 * Parses an inline JWKS JSON string. Accepts `{ keys: [...] }` or a bare
 * array `[...]` (wrapped as `{ keys: [...] }`). Returns `null` for missing
 * or malformed input.
 *
 * @internal
 */
function parseJwks(raw: string | undefined): JSONWebKeySet | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) return { keys: parsed }
    if (parsed?.keys && Array.isArray(parsed.keys))
      return parsed as JSONWebKeySet
    return null
  } catch {
    return null
  }
}

/**
 * Returns true if the hostname is a loopback address — `localhost`,
 * `*.localhost`, `127.0.0.0/8`, or `::1`. Browsers treat these as secure
 * contexts because traffic never leaves the machine.
 *
 * @internal
 */
function isLoopbackHost(hostname: string): boolean {
  if (hostname === 'localhost' || hostname.endsWith('.localhost')) return true
  // URL.hostname keeps the brackets for IPv6 literals (e.g. "[::1]").
  if (hostname === '[::1]') return true
  if (/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true
  return false
}

/**
 * Parses a JWKS endpoint URL. `https://` is always accepted. Plain `http://`
 * is accepted only for loopback hosts (`localhost`, `127.0.0.0/8`, `::1`) so
 * the Supabase CLI flow works against `http://localhost:54321`. For any
 * other host, http is rejected: a MITM on the JWKS fetch could swap in an
 * attacker-controlled key and forge JWTs that pass verification. Returns
 * `null` for missing or malformed input.
 *
 * @internal
 */
function parseJwksUrl(raw: string | undefined): URL | null {
  if (!raw) return null
  const trimmed = raw.trim()
  try {
    const url = new URL(trimmed)
    if (url.protocol === 'https:') return url
    if (url.protocol === 'http:' && isLoopbackHost(url.hostname)) return url
    return null
  } catch {
    return null
  }
}

/**
 * Resolves the JWKS source from `SUPABASE_JWKS` (inline JSON) or
 * `SUPABASE_JWKS_URL` (https endpoint), falling back to the project's
 * well-known JWKS endpoint derived from the project URL. `SUPABASE_JWKS` wins
 * when set; `SUPABASE_JWKS_URL` is only consulted if `SUPABASE_JWKS` is
 * absent; the derived URL only when both are absent. Each variable is treated
 * as authoritative — if set but malformed, the result is `null` and neither
 * the other variable nor the derived URL is consulted as a fallback.
 *
 * The derivation reads `SUPABASE_PUBLIC_URL` first, then `supabaseUrl` (the
 * URL {@link resolveEnv} already resolved, so an `overrides.url` reaches the
 * derivation), then `SUPABASE_URL`. This is the same order
 * `defaultAuthorizationServer` uses for the OAuth issuer: on self-hosted
 * stacks `SUPABASE_URL` is the Docker-internal gateway (`http://kong:8000`)
 * and `SUPABASE_PUBLIC_URL` carries the externally reachable domain.
 *
 * @param supabaseUrl - The already-resolved project URL, if the caller has one.
 * @param read - Reads a variable; defaults to the runtime environment.
 *
 * @internal
 */
export function resolveJwks(
  supabaseUrl?: string,
  read: EnvReader = getEnvVar,
): JSONWebKeySet | URL | null {
  const rawJwks = read('SUPABASE_JWKS')
  if (rawJwks && rawJwks.trim()) {
    return parseJwks(rawJwks)
  }
  const rawJwksUrl = read('SUPABASE_JWKS_URL')
  if (rawJwksUrl && rawJwksUrl.trim()) {
    return parseJwksUrl(rawJwksUrl)
  }
  const publicUrl = read('SUPABASE_PUBLIC_URL')
  if (publicUrl && publicUrl.trim()) {
    return deriveJwksUrl(publicUrl)
  }
  return deriveJwksUrl(supabaseUrl ?? read('SUPABASE_URL'))
}

/**
 * Derives the project's JWKS endpoint from a project URL when neither
 * `SUPABASE_JWKS` nor `SUPABASE_JWKS_URL` is set. Every Supabase project
 * publishes its signing keys at `{url}/auth/v1/.well-known/jwks.json`, so
 * `auth: 'user'` works with only `SUPABASE_URL` configured, as it already does
 * on Edge Functions where the JWKS is injected.
 *
 * The same transport rule as `SUPABASE_JWKS_URL` applies: https, or http on
 * a loopback host. A Docker-internal URL such as `http://kong:8000` yields
 * `null`, so a token cannot be verified against keys fetched over a
 * non-loopback plaintext hop. Self-hosted stacks set `SUPABASE_PUBLIC_URL`
 * to the external domain, which {@link resolveJwks} prefers for exactly this
 * reason.
 *
 * @internal
 */
export function deriveJwksUrl(rawUrl: string | undefined): URL | null {
  if (!rawUrl || !rawUrl.trim()) return null
  try {
    const base = new URL(rawUrl.trim())
    base.pathname =
      base.pathname.replace(/\/+$/, '') + '/auth/v1/.well-known/jwks.json'
    base.search = ''
    base.hash = ''
    return parseJwksUrl(base.href)
  } catch {
    return null
  }
}

/**
 * Resolves Supabase environment configuration from runtime environment variables.
 *
 * Reads `SUPABASE_URL`, keys (`SUPABASE_PUBLISHABLE_KEYS` / `SUPABASE_SECRET_KEYS`),
 * and the JWKS source (`SUPABASE_JWKS` for inline keys, `SUPABASE_JWKS_URL`
 * for a remote endpoint, or the well-known endpoint derived from
 * `SUPABASE_PUBLIC_URL` / the resolved `url`). Works across Deno, Node.js,
 * and Bun. For Cloudflare Workers, use `overrides` or enable node-compat.
 *
 * A Vercel Marketplace integration connected with a custom prefix names the
 * variables `DB1_SUPABASE_URL`, `DB1_SUPABASE_PUBLISHABLE_KEY` and so on.
 * Pass `prefix` to read those names instead of the plain ones, for every
 * variable including the JWKS and public URL. On Node.js and Bun, also pass
 * `source` (for example `process.env`), because the package reads
 * `process.env` only by literal names. `source` without a prefix replaces the
 * runtime environment, for example with a Workers `env` binding.
 *
 * @param overrides - Partial values that take precedence over env vars, plus
 * the optional `prefix` and `source` that choose where env vars are read.
 * @returns `{ data: SupabaseEnv, error: null }` on success, `{ data: null, error: EnvError }` on failure.
 *
 * @example Reading and overriding env vars
 * ```ts
 * const { data: env, error } = resolveEnv()
 * if (error) throw error
 *
 * // Override for tests
 * const { data: env } = resolveEnv({ url: 'http://localhost:54321' })
 *
 * // Read DB1_SUPABASE_URL, DB1_SUPABASE_PUBLISHABLE_KEY, ...
 * const { data: db1 } = resolveEnv({ prefix: 'DB1', source: process.env })
 * ```
 *
 * @category Primitives
 */
export function resolveEnv(
  overrides?: SupabaseEnvOverrides,
): { data: SupabaseEnv; error: null } | { data: null; error: EnvError } {
  const read = createEnvReader(overrides)
  if (!read) {
    return {
      data: null,
      error: new EnvError(
        `env.prefix "${overrides?.prefix}" needs env.source outside Deno.`,
        EnvGenericError,
        {
          hint:
            'Pass the variables to read the prefixed names from, for example ' +
            '`env: { prefix, source: process.env }`.',
        },
      ),
    }
  }

  const url = overrides?.url ?? read('SUPABASE_URL')

  if (!url) {
    return {
      data: null,
      error: Errors[MissingSupabaseURLError](),
    }
  }

  const data: SupabaseEnv = {
    url,
    publishableKeys:
      overrides?.publishableKeys ??
      resolveKeys(
        'SUPABASE_PUBLISHABLE_KEY',
        'SUPABASE_PUBLISHABLE_KEYS',
        read,
      ),
    secretKeys:
      overrides?.secretKeys ??
      resolveKeys('SUPABASE_SECRET_KEY', 'SUPABASE_SECRET_KEYS', read),
    jwks: overrides?.jwks ?? resolveJwks(url, read),
  }

  return { data, error: null }
}
