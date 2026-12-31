import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  resolveAdminClientEnv,
  resolveContextClientEnv,
  resolveEnv,
  resolveJwks,
} from './resolve-env.js'
import { MissingSupabaseURLError } from '../errors.js'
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
})

describe('resolveContextClientEnv', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('returns MissingSupabaseURLError when SUPABASE_URL is missing', () => {
    vi.stubEnv('SUPABASE_URL', '')
    const result = resolveContextClientEnv()
    expect(result.data).toBeNull()
    expect(result.error!.code).toBe(MissingSupabaseURLError)
  })

  it('resolves url and publishableKeys without parsing secretKeys or JWKS', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_only')
    vi.stubEnv('SUPABASE_SECRET_KEYS', '{"default":"sb_secret_unused"}')
    vi.stubEnv('SUPABASE_JWKS', '{"keys":[{"kty":"EC","kid":"unused"}]}')
    vi.stubEnv('SUPABASE_JWKS_URL', 'not-a-valid-url')

    const parseSpy = vi.spyOn(JSON, 'parse')
    const result = resolveContextClientEnv()

    expect(result.error).toBeNull()
    expect(result.data).toEqual({
      url: 'https://test.supabase.co',
      publishableKeys: { default: 'sb_publishable_only' },
    })
    expect(parseSpy).not.toHaveBeenCalled()
  })

  it('succeeds even when SUPABASE_JWKS is malformed JSON', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_only')
    vi.stubEnv('SUPABASE_JWKS', '{broken-json')

    const result = resolveContextClientEnv()
    expect(result.error).toBeNull()
    expect(result.data!.publishableKeys).toEqual({
      default: 'sb_publishable_only',
    })
  })
})

describe('resolveAdminClientEnv', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('returns MissingSupabaseURLError when SUPABASE_URL is missing', () => {
    vi.stubEnv('SUPABASE_URL', '')
    const result = resolveAdminClientEnv()
    expect(result.data).toBeNull()
    expect(result.error!.code).toBe(MissingSupabaseURLError)
  })

  it('resolves url and secretKeys without parsing publishableKeys or JWKS', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv('SUPABASE_SECRET_KEY', 'sb_secret_only')
    vi.stubEnv(
      'SUPABASE_PUBLISHABLE_KEYS',
      '{"default":"sb_publishable_unused"}',
    )
    vi.stubEnv('SUPABASE_JWKS', '{"keys":[{"kty":"EC","kid":"unused"}]}')
    vi.stubEnv('SUPABASE_JWKS_URL', 'not-a-valid-url')

    const parseSpy = vi.spyOn(JSON, 'parse')
    const result = resolveAdminClientEnv()

    expect(result.error).toBeNull()
    expect(result.data).toEqual({
      url: 'https://test.supabase.co',
      secretKeys: { default: 'sb_secret_only' },
    })
    expect(parseSpy).not.toHaveBeenCalled()
  })

  it('succeeds even when SUPABASE_JWKS is malformed JSON', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv('SUPABASE_SECRET_KEY', 'sb_secret_only')
    vi.stubEnv('SUPABASE_JWKS', '{broken-json')

    const result = resolveAdminClientEnv()
    expect(result.error).toBeNull()
    expect(result.data!.secretKeys).toEqual({ default: 'sb_secret_only' })
  })
})

describe('inline SUPABASE_JWKS caching', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('caches parsed SUPABASE_JWKS by raw string and returns the same object reference', () => {
    const rawJwks = JSON.stringify({
      keys: [{ kty: 'EC', crv: 'P-256', kid: 'cache-hit-key' }],
    })
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv('SUPABASE_JWKS', rawJwks)

    const parseSpy = vi.spyOn(JSON, 'parse')
    const first = resolveEnv()
    const second = resolveEnv()
    const direct = resolveJwks()

    expect(first.error).toBeNull()
    expect(second.error).toBeNull()
    expect(first.data!.jwks).toBe(second.data!.jwks)
    expect(direct).toBe(first.data!.jwks)
    expect(parseSpy).toHaveBeenCalledTimes(1)
  })

  it('invalidates the cache when SUPABASE_JWKS changes', () => {
    const jwksA = JSON.stringify({
      keys: [{ kty: 'EC', crv: 'P-256', kid: 'key-a' }],
    })
    const jwksB = JSON.stringify({
      keys: [{ kty: 'EC', crv: 'P-256', kid: 'key-b' }],
    })
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv('SUPABASE_JWKS', jwksA)

    const first = resolveEnv()
    vi.stubEnv('SUPABASE_JWKS', jwksB)
    const second = resolveEnv()

    expect(first.data!.jwks).not.toBe(second.data!.jwks)
    expect(second.data!.jwks).toEqual({
      keys: [{ kty: 'EC', crv: 'P-256', kid: 'key-b' }],
    })
  })

  it('returns null for malformed SUPABASE_JWKS and recovers when updated', () => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
    vi.stubEnv('SUPABASE_JWKS', '{malformed-cache-test')

    const parseSpy = vi.spyOn(JSON, 'parse')
    expect(resolveEnv().data!.jwks).toBeNull()
    expect(resolveEnv().data!.jwks).toBeNull()
    expect(parseSpy).toHaveBeenCalledTimes(1)

    const validJwks = JSON.stringify([{ kty: 'EC', kid: 'recovered-key' }])
    vi.stubEnv('SUPABASE_JWKS', validJwks)
    expect(resolveEnv().data!.jwks).toEqual({
      keys: [{ kty: 'EC', kid: 'recovered-key' }],
    })
  })
})
