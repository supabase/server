import { describe, expect, it } from 'vitest'

import {
  EnvError,
  MissingDefaultPublishableKeyError,
  MissingPublishableKeyError,
} from '../errors.js'
import { createContextClient } from './create-context-client.js'

const validEnv = {
  url: 'https://test.supabase.co',
  publishableKeys: { default: 'sb_publishable_xyz' },
  secretKeys: { default: 'sb_secret_xyz' },
  jwks: null,
}

describe('createContextClient', () => {
  it('creates client with valid env', () => {
    const client = createContextClient({
      auth: { token: 'test-token' },
      env: validEnv,
    })
    expect(client).toBeDefined()
  })

  it('throws EnvError when SUPABASE_URL is missing', () => {
    expect(() =>
      createContextClient({
        auth: { token: 'test-token' },
        env: {
          url: '',
          publishableKeys: { default: 'sb_publishable_xyz' },
          secretKeys: { default: 'sb_secret_xyz' },
          jwks: null,
        },
      }),
    ).toThrow(EnvError)
  })

  it('throws EnvError when publishable keys are empty', () => {
    expect(() =>
      createContextClient({
        auth: { token: 'test-token' },
        env: {
          url: 'https://test.supabase.co',
          publishableKeys: {},
          secretKeys: { default: 'sb_secret_xyz' },
          jwks: null,
        },
      }),
    ).toThrow(EnvError)

    try {
      createContextClient({
        auth: { token: 'test-token' },
        env: {
          url: 'https://test.supabase.co',
          publishableKeys: {},
          secretKeys: { default: 'sb_secret_xyz' },
          jwks: null,
        },
      })
    } catch (e) {
      expect(e).toBeInstanceOf(EnvError)
      expect((e as EnvError).code).toBe(MissingDefaultPublishableKeyError)
    }
  })

  it('uses the named key when keyName is provided', () => {
    const env = {
      url: 'https://test.supabase.co',
      publishableKeys: {
        default: 'sb_publishable_default',
        web: 'sb_publishable_web',
        mobile: 'sb_publishable_mobile',
      },
      secretKeys: { default: 'sb_secret_xyz' },
      jwks: null,
    }
    const client = createContextClient({
      auth: { token: 'test-token', keyName: 'web' },
      env,
    })
    expect(client).toBeDefined()
  })

  it('throws when named key does not exist', () => {
    expect(() =>
      createContextClient({
        auth: { token: 'test-token', keyName: 'nonexistent' },
        env: validEnv,
      }),
    ).toThrow(EnvError)

    try {
      createContextClient({
        auth: { token: 'test-token', keyName: 'nonexistent' },
        env: validEnv,
      })
    } catch (e) {
      expect(e).toBeInstanceOf(EnvError)
      expect((e as EnvError).code).toBe(MissingPublishableKeyError)
    }
  })

  it('falls back to default key when keyName is null', () => {
    const env = {
      url: 'https://test.supabase.co',
      publishableKeys: {
        default: 'sb_publishable_default',
        web: 'sb_publishable_web',
      },
      secretKeys: { default: 'sb_secret_xyz' },
      jwks: null,
    }
    const client = createContextClient({
      auth: { token: 'test-token', keyName: null },
      env,
    })
    expect(client).toBeDefined()
  })

  it('falls back to first available key when no default exists and keyName is null', () => {
    const env = {
      url: 'https://test.supabase.co',
      publishableKeys: {
        web: 'sb_publishable_web',
        mobile: 'sb_publishable_mobile',
      },
      secretKeys: { default: 'sb_secret_xyz' },
      jwks: null,
    }
    const client = createContextClient({
      auth: { token: 'test-token', keyName: null },
      env,
    })
    expect(client).toBeDefined()
  })

  it('throws when keyName is null and publishable keys are empty', () => {
    const env = {
      url: 'https://test.supabase.co',
      publishableKeys: {},
      secretKeys: { default: 'sb_secret_xyz' },
      jwks: null,
    }
    expect(() =>
      createContextClient({
        auth: { token: 'test-token', keyName: null },
        env,
      }),
    ).toThrow(EnvError)
  })

  it('creates client with custom supabaseOptions', () => {
    const client = createContextClient({
      auth: { token: 'test-token' },
      env: validEnv,
      supabaseOptions: { db: { schema: 'api' } },
    })
    expect(client).toBeDefined()
  })

  it('creates client with supabaseOptions without token', () => {
    const client = createContextClient({
      env: validEnv,
      supabaseOptions: { db: { schema: 'api' } },
    })
    expect(client).toBeDefined()
  })

  describe('authClient', () => {
    function recordingFetch() {
      const calls: Headers[] = []
      const fetch = async (_input: RequestInfo | URL, init?: RequestInit) => {
        calls.push(new Headers(init?.headers))
        return new Response('[]', {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return { calls, fetch }
    }

    it('builds the auth client by default', () => {
      const client = createContextClient({
        auth: { token: 'user-token' },
        env: validEnv,
      })
      expect(typeof client.auth.getUser).toBe('function')
    })

    it('skips the auth client with authClient: false and a token', () => {
      const client = createContextClient({
        auth: { token: 'user-token' },
        env: validEnv,
        authClient: false,
      })
      expect(() => client.auth.getUser).toThrow(/accessToken/)
    })

    it('keeps the auth client with authClient: false and no token', () => {
      const client = createContextClient({
        env: validEnv,
        authClient: false,
      })
      expect(typeof client.auth.getUser).toBe('function')
    })

    it('sends the verified token on data requests with authClient: false', async () => {
      const { calls, fetch } = recordingFetch()
      const client = createContextClient({
        auth: { token: 'user-token' },
        env: validEnv,
        authClient: false,
        supabaseOptions: { global: { fetch } },
      })
      await client.from('items').select('*')
      expect(calls).toHaveLength(1)
      expect(calls[0]!.get('Authorization')).toBe('Bearer user-token')
      expect(calls[0]!.get('apikey')).toBe('sb_publishable_xyz')
    })

    it('still strips a caller-supplied accessToken', async () => {
      const { calls, fetch } = recordingFetch()
      const client = createContextClient({
        env: validEnv,
        supabaseOptions: {
          global: { fetch },
          accessToken: async () => 'forged-token',
        },
      })
      await client.from('items').select('*')
      expect(calls[0]!.get('Authorization')).not.toBe('Bearer forged-token')
      expect(typeof client.auth.getUser).toBe('function')
    })
  })
})
