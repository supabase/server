import { readFileSync } from 'node:fs'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { resolveEnv } from './resolve-env.js'
import { EnvGenericError, MissingSupabaseURLError } from '../errors.js'
import type { JSONWebKeySet } from 'jose'

describe('resolveEnv', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('returns error when SUPABASE_URL is missing', () => {
    const result = resolveEnv()
    expect(result.error).not.toBeNull()
    expect(result.error!.code).toBe(MissingSupabaseURLError)
  })

  it('reads SUPABASE_URL from process.env', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    const result = resolveEnv()
    expect(result.error).toBeNull()
    expect(result.data!.url).toBe('https://test.supabase.co')
  })

  it('parses JSON publishable keys', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv(
      'SUPABASE_PUBLISHABLE_KEYS',
      JSON.stringify({
        web: 'sb_publishable_abc',
        mobile: 'sb_publishable_def',
      }),
    )
    const result = resolveEnv()
    expect(result.data!.publishableKeys).toEqual({
      web: 'sb_publishable_abc',
      mobile: 'sb_publishable_def',
    })
  })

  it('returns empty object for invalid JSON keys', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEYS', 'not-json')
    const result = resolveEnv()
    expect(result.data!.publishableKeys).toEqual({})
  })

  it('parses JWKS as JSON', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    const jwks = { keys: [{ kty: 'RSA', n: 'test', e: 'AQAB' }] }
    vi.stubEnv('SUPABASE_JWKS', JSON.stringify(jwks))
    const result = resolveEnv()
    expect(result.data!.jwks).toEqual(jwks)
  })

  it('wraps bare JWKS array in { keys } object', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    const keys = [{ kty: 'EC', crv: 'P-256', x: 'test', y: 'test' }]
    vi.stubEnv('SUPABASE_JWKS', JSON.stringify(keys))
    const result = resolveEnv()
    expect(result.data!.jwks).toEqual({ keys })
  })

  it('returns null jwks for invalid JSON', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv('SUPABASE_JWKS', 'not-json')
    const result = resolveEnv()
    expect(result.data!.jwks).toBeNull()
  })

  it('parses SUPABASE_JWKS_URL into a URL object', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv(
      'SUPABASE_JWKS_URL',
      'https://test.supabase.co/auth/v1/.well-known/jwks.json',
    )
    const result = resolveEnv()
    expect(result.data!.jwks).toBeInstanceOf(URL)
    expect((result.data!.jwks as URL).href).toBe(
      'https://test.supabase.co/auth/v1/.well-known/jwks.json',
    )
  })

  it.each([
    ['plain hostname', 'http://example.com/jwks.json'],
    ['public IP', 'http://1.2.3.4/jwks.json'],
    ['private IP (non-loopback)', 'http://10.0.0.1/jwks.json'],
    ['localhost prefix attack', 'http://localhost.evil.com/jwks.json'],
  ])(
    'rejects http SUPABASE_JWKS_URL on non-loopback host (%s)',
    (_label, value) => {
      vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
      vi.stubEnv('SUPABASE_JWKS_URL', value)
      const result = resolveEnv()
      expect(result.data!.jwks).toBeNull()
    },
  )

  it.each([
    ['localhost', 'http://localhost:54321/auth/v1/.well-known/jwks.json'],
    ['127.0.0.1', 'http://127.0.0.1:54321/auth/v1/jwks'],
    ['127.x range', 'http://127.0.0.5/jwks.json'],
    ['::1', 'http://[::1]:54321/jwks.json'],
    ['*.localhost subdomain', 'http://api.localhost/jwks.json'],
  ])(
    'allows http SUPABASE_JWKS_URL for loopback host (%s)',
    (_label, value) => {
      vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
      vi.stubEnv('SUPABASE_JWKS_URL', value)
      const result = resolveEnv()
      expect(result.data!.jwks).toBeInstanceOf(URL)
    },
  )

  it.each([
    ['unclosed IPv6 bracket', 'https://[invalid'],
    ['scheme only, no host', 'https://'],
  ])('returns null for malformed SUPABASE_JWKS_URL (%s)', (_label, value) => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv('SUPABASE_JWKS_URL', value)
    const result = resolveEnv()
    expect(result.data!.jwks).toBeNull()
  })

  it('trims whitespace around SUPABASE_JWKS_URL values', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv('SUPABASE_JWKS_URL', '   https://example.com/jwks.json\n')
    const result = resolveEnv()
    expect(result.data!.jwks).toBeInstanceOf(URL)
    expect((result.data!.jwks as URL).href).toBe(
      'https://example.com/jwks.json',
    )
  })

  it('rejects a URL value placed in SUPABASE_JWKS (mixed-type protection)', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv('SUPABASE_JWKS', 'https://example.com/jwks.json')
    const result = resolveEnv()
    expect(result.data!.jwks).toBeNull()
  })

  it('derives the well-known JWKS URL from an https SUPABASE_URL when nothing else is set', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    const result = resolveEnv()
    expect(result.data!.jwks).toBeInstanceOf(URL)
    expect((result.data!.jwks as URL).href).toBe(
      'https://test.supabase.co/auth/v1/.well-known/jwks.json',
    )
  })

  it('derives the JWKS URL from a loopback http SUPABASE_URL (local CLI)', () => {
    vi.stubEnv('SUPABASE_URL', 'http://127.0.0.1:54321')
    const result = resolveEnv()
    expect((result.data!.jwks as URL).href).toBe(
      'http://127.0.0.1:54321/auth/v1/.well-known/jwks.json',
    )
  })

  it('does not derive a JWKS URL from a non-loopback http SUPABASE_URL', () => {
    vi.stubEnv('SUPABASE_URL', 'http://kong:8000')
    const result = resolveEnv()
    expect(result.data!.jwks).toBeNull()
  })

  it('derives the JWKS URL from overrides.url when SUPABASE_URL is unset', () => {
    const result = resolveEnv({ url: 'http://localhost:54321' })
    expect(result.error).toBeNull()
    expect((result.data!.jwks as URL).href).toBe(
      'http://localhost:54321/auth/v1/.well-known/jwks.json',
    )
  })

  it('derives from overrides.url rather than SUPABASE_URL when both are set', () => {
    vi.stubEnv('SUPABASE_URL', 'https://env.supabase.co')
    const result = resolveEnv({ url: 'https://override.supabase.co' })
    expect((result.data!.jwks as URL).href).toBe(
      'https://override.supabase.co/auth/v1/.well-known/jwks.json',
    )
  })

  it('derives from SUPABASE_PUBLIC_URL before SUPABASE_URL (self-hosted)', () => {
    vi.stubEnv('SUPABASE_URL', 'http://kong:8000')
    vi.stubEnv('SUPABASE_PUBLIC_URL', 'https://supabase.example.com')
    const result = resolveEnv()
    expect(result.data!.url).toBe('http://kong:8000')
    expect((result.data!.jwks as URL).href).toBe(
      'https://supabase.example.com/auth/v1/.well-known/jwks.json',
    )
  })

  it('SUPABASE_PUBLIC_URL outranks overrides.url for the derivation', () => {
    vi.stubEnv('SUPABASE_PUBLIC_URL', 'https://supabase.example.com')
    const result = resolveEnv({ url: 'http://kong:8000' })
    expect((result.data!.jwks as URL).href).toBe(
      'https://supabase.example.com/auth/v1/.well-known/jwks.json',
    )
  })

  it('a non-loopback http SUPABASE_PUBLIC_URL is authoritative and yields null', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv('SUPABASE_PUBLIC_URL', 'http://supabase.example.com')
    const result = resolveEnv()
    expect(result.data!.jwks).toBeNull()
  })

  it('SUPABASE_JWKS_URL wins over SUPABASE_PUBLIC_URL', () => {
    vi.stubEnv('SUPABASE_URL', 'http://kong:8000')
    vi.stubEnv('SUPABASE_PUBLIC_URL', 'https://supabase.example.com')
    vi.stubEnv(
      'SUPABASE_JWKS_URL',
      'https://other.example.com/.well-known/jwks.json',
    )
    const result = resolveEnv()
    expect((result.data!.jwks as URL).href).toBe(
      'https://other.example.com/.well-known/jwks.json',
    )
  })

  it('strips a trailing slash from SUPABASE_URL before deriving', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co/')
    const result = resolveEnv()
    expect((result.data!.jwks as URL).href).toBe(
      'https://test.supabase.co/auth/v1/.well-known/jwks.json',
    )
  })

  it('a malformed SUPABASE_JWKS_URL is authoritative and blocks the derived fallback', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv('SUPABASE_JWKS_URL', 'not a url')
    const result = resolveEnv()
    expect(result.data!.jwks).toBeNull()
  })

  it('SUPABASE_JWKS wins over SUPABASE_JWKS_URL when both are set', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    const inline = { keys: [{ kty: 'RSA', n: 'inline', e: 'AQAB' }] }
    vi.stubEnv('SUPABASE_JWKS', JSON.stringify(inline))
    vi.stubEnv('SUPABASE_JWKS_URL', 'https://example.com/jwks.json')
    const result = resolveEnv()
    expect(result.data!.jwks).toEqual(inline)
  })

  it('does not fall through to SUPABASE_JWKS_URL when SUPABASE_JWKS is malformed', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv('SUPABASE_JWKS', 'not-json')
    vi.stubEnv('SUPABASE_JWKS_URL', 'https://example.com/jwks.json')
    const result = resolveEnv()
    expect(result.data!.jwks).toBeNull()
  })

  it('falls through to SUPABASE_JWKS_URL when SUPABASE_JWKS is unset or empty', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv('SUPABASE_JWKS', '')
    vi.stubEnv('SUPABASE_JWKS_URL', 'https://example.com/jwks.json')
    const result = resolveEnv()
    expect(result.data!.jwks).toBeInstanceOf(URL)
  })

  it('passes URL overrides through unchanged', () => {
    const url = new URL('https://example.com/jwks.json')
    const result = resolveEnv({
      url: 'https://test.supabase.co',
      jwks: url,
    })
    expect(result.data!.jwks).toBe(url)
  })

  it.each([
    ['a primitive', '1'],
    ['an empty object', '{}'],
    ['an object with non-array keys', '{"keys":"nope"}'],
    ['a string', '"hello"'],
    ['null', 'null'],
    ['a boolean', 'true'],
  ])('returns null jwks for valid JSON that is %s', (_label, value) => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv('SUPABASE_JWKS', value)
    const result = resolveEnv()
    expect(result.data!.jwks).toBeNull()
  })

  it('reads singular SUPABASE_PUBLISHABLE_KEY as { default: value }', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test_123')
    const result = resolveEnv()
    expect(result.data!.publishableKeys).toEqual({
      default: 'sb_publishable_test_123',
    })
  })

  it('reads singular SUPABASE_SECRET_KEY as { default: value }', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv('SUPABASE_SECRET_KEY', 'sb_secret_test_456')
    const result = resolveEnv()
    expect(result.data!.secretKeys).toEqual({ default: 'sb_secret_test_456' })
  })

  it('prefers plural over singular when both are set', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_singular')
    vi.stubEnv(
      'SUPABASE_PUBLISHABLE_KEYS',
      JSON.stringify({
        web: 'sb_publishable_web',
        mobile: 'sb_publishable_mobile',
      }),
    )
    const result = resolveEnv()
    expect(result.data!.publishableKeys).toEqual({
      web: 'sb_publishable_web',
      mobile: 'sb_publishable_mobile',
    })
  })

  it('parses platform env vars with multiple keys and JWKS array', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv(
      'SUPABASE_PUBLISHABLE_KEYS',
      '{"default":"sb_publishable_fake_default_key","test":"sb_publishable_fake_test_key"}',
    )
    vi.stubEnv(
      'SUPABASE_SECRET_KEYS',
      '{"default":"sb_secret_fake_default_key_val","internal":"sb_secret_fake_internal_key"}',
    )
    vi.stubEnv(
      'SUPABASE_JWKS',
      '[{"x":"aN7ek2W_m0BCBoy2vnfwd_785kEfMCcAMGznUg3ut34","y":"7vftLMpD-fRUFmhrqOIfS6ApmCzKgbE6dFsP4o5BCso","alg":"ES256","crv":"P-256","ext":true,"kid":"cb770052-bdd3-4f5e-8d6f-8836046b7c93","kty":"EC","key_ops":["verify"]},{"x":"vwGP-KLJgwv0LHlZEd-7AksGdnznPFcodh4kEKjWUV0","y":"hOyozpKPMwFu8iFGC6QJLqOmDdrNTLyBxiWhKoSSg58","alg":"ES256","crv":"P-256","ext":true,"kid":"9a9933f7-e18f-4d6f-a791-9a992845a27b","kty":"EC","key_ops":["verify"]}]',
    )
    const result = resolveEnv()
    expect(result.error).toBeNull()
    expect(result.data!.publishableKeys).toEqual({
      default: 'sb_publishable_fake_default_key',
      test: 'sb_publishable_fake_test_key',
    })
    expect(result.data!.secretKeys).toEqual({
      default: 'sb_secret_fake_default_key_val',
      internal: 'sb_secret_fake_internal_key',
    })
    const jwks = result.data!.jwks as JSONWebKeySet
    expect(jwks.keys).toHaveLength(2)
    expect((jwks.keys[0] as Record<string, unknown>).kid).toBe(
      'cb770052-bdd3-4f5e-8d6f-8836046b7c93',
    )
    expect((jwks.keys[1] as Record<string, unknown>).kid).toBe(
      '9a9933f7-e18f-4d6f-a791-9a992845a27b',
    )
  })

  it('uses overrides when provided', () => {
    const result = resolveEnv({
      url: 'https://override.supabase.co',
      publishableKeys: { test: 'sb_publishable_override' },
    })
    expect(result.data!.url).toBe('https://override.supabase.co')
    expect(result.data!.publishableKeys).toEqual({
      test: 'sb_publishable_override',
    })
  })

  it('reads every variable from process.env by its literal name', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_one')
    vi.stubEnv('SUPABASE_SECRET_KEY', 'sb_secret_one')
    vi.stubEnv('SUPABASE_JWKS_URL', 'https://keys.example.com/jwks.json')
    const result = resolveEnv()
    expect(result.data).toEqual({
      url: 'https://test.supabase.co',
      publishableKeys: { default: 'sb_publishable_one' },
      secretKeys: { default: 'sb_secret_one' },
      jwks: new URL('https://keys.example.com/jwks.json'),
    })
  })

  it('never reads process.env with a computed key or passes it around', () => {
    // Bundlers that track environment reads (Next.js durable "use cache"
    // entries) treat a computed access as a read of every variable.
    const code = readFileSync(
      new URL('./resolve-env.ts', import.meta.url),
      'utf8',
    )
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '')
    expect(code).toContain('process.env.SUPABASE_URL')
    // `process.env[key]`, `fn(process.env)`, `const env = process.env` and
    // `{ ...process.env }` all make the module depend on every variable.
    expect(code).not.toMatch(/process\.env\s*\[/)
    expect(code).not.toMatch(/[(,]\s*process\.env\s*[,)]/)
    expect(code).not.toMatch(/=\s*process\.env\s*;?\s*$/m)
    expect(code).not.toMatch(/\.\.\.\s*process\.env/)
  })

  describe('prefix', () => {
    const db1 = {
      DB1_SUPABASE_URL: 'https://db1.supabase.co',
      DB1_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_db1',
      DB1_SUPABASE_SECRET_KEYS: JSON.stringify({ default: 'sb_secret_db1' }),
    }

    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it('reads the prefixed names from source', () => {
      const result = resolveEnv({ prefix: 'DB1', source: db1 })
      expect(result.error).toBeNull()
      expect(result.data).toEqual({
        url: 'https://db1.supabase.co',
        publishableKeys: { default: 'sb_publishable_db1' },
        secretKeys: { default: 'sb_secret_db1' },
        jwks: new URL('https://db1.supabase.co/auth/v1/.well-known/jwks.json'),
      })
    })

    it('never falls back to the plain names, including the JWKS ones', () => {
      vi.stubEnv('SUPABASE_URL', 'https://other.supabase.co')
      vi.stubEnv('SUPABASE_SECRET_KEY', 'sb_secret_other')
      vi.stubEnv('SUPABASE_JWKS_URL', 'https://other.example.com/jwks.json')
      vi.stubEnv('SUPABASE_PUBLIC_URL', 'https://other.example.com')
      const source = {
        ...db1,
        SUPABASE_URL: 'https://other.supabase.co',
        SUPABASE_JWKS_URL: 'https://other.example.com/jwks.json',
      }
      const result = resolveEnv({ prefix: 'DB1', source })
      expect(result.data!.url).toBe('https://db1.supabase.co')
      expect((result.data!.jwks as URL).href).toBe(
        'https://db1.supabase.co/auth/v1/.well-known/jwks.json',
      )
    })

    it('reads the prefixed JWKS variables', () => {
      const result = resolveEnv({
        prefix: 'DB1',
        source: {
          ...db1,
          DB1_SUPABASE_JWKS_URL: 'https://keys.example.com/jwks.json',
        },
      })
      expect((result.data!.jwks as URL).href).toBe(
        'https://keys.example.com/jwks.json',
      )
    })

    it('returns MissingSupabaseURLError when the prefixed URL is unset', () => {
      vi.stubEnv('SUPABASE_URL', 'https://other.supabase.co')
      const result = resolveEnv({ prefix: 'DB2', source: db1 })
      expect(result.error!.code).toBe(MissingSupabaseURLError)
    })

    it('lets explicit overrides win over prefixed variables', () => {
      const result = resolveEnv({
        prefix: 'DB1',
        source: db1,
        url: 'https://override.supabase.co',
      })
      expect(result.data!.url).toBe('https://override.supabase.co')
      expect(result.data!.publishableKeys).toEqual({
        default: 'sb_publishable_db1',
      })
    })

    it('needs source outside Deno', () => {
      vi.stubEnv('DB1_SUPABASE_URL', 'https://db1.supabase.co')
      const result = resolveEnv({ prefix: 'DB1' })
      expect(result.data).toBeNull()
      expect(result.error!.code).toBe(EnvGenericError)
    })

    it('reads the prefixed names from Deno.env without source', () => {
      vi.stubGlobal('Deno', {
        env: { get: (key: string) => db1[key as keyof typeof db1] },
      })
      const result = resolveEnv({ prefix: 'DB1' })
      expect(result.data!.url).toBe('https://db1.supabase.co')
      expect(result.data!.publishableKeys).toEqual({
        default: 'sb_publishable_db1',
      })
    })
  })

  it('reads the plain names from source when no prefix is set', () => {
    vi.stubEnv('SUPABASE_URL', 'https://other.supabase.co')
    const result = resolveEnv({
      source: { SUPABASE_URL: 'https://source.supabase.co' },
    })
    expect(result.data!.url).toBe('https://source.supabase.co')
  })
})
