import { describe, expectTypeOf, it } from 'vitest'

import type { AuthConfig, JWTClaims, WithSupabaseConfig } from './types.js'

/**
 * `AuthConfig` is enforced by `tsc`, not by vitest: the `@ts-expect-error`
 * lines below fail `pnpm typecheck` if the type ever starts accepting an
 * ordering it shouldn't, and fail it just as loudly if it starts rejecting
 * one it should accept (an unused `@ts-expect-error` is itself an error).
 */
describe('AuthConfig', () => {
  it('accepts a single mode unwrapped, keyed or not', () => {
    expectTypeOf<'user'>().toExtend<AuthConfig>()
    expectTypeOf<'secret'>().toExtend<AuthConfig>()
    expectTypeOf<'publishable:mobile'>().toExtend<AuthConfig>()
    expectTypeOf<'secret:*'>().toExtend<AuthConfig>()
  })

  it('accepts the wrapped form of a single mode too', () => {
    const bare: AuthConfig = 'user'
    const wrapped: AuthConfig = ['user']
    void bare
    void wrapped
  })

  it('accepts an ordered list of credentialed modes', () => {
    const ordered: AuthConfig = ['secret', 'user']
    const keyed: AuthConfig = ['user', 'publishable:web_app', 'secret:*']
    void ordered
    void keyed
  })

  it('accepts bare "none", and "none" as the last entry of a list', () => {
    const bare: AuthConfig = 'none'
    const optionalUser: AuthConfig = ['user', 'none']
    const optionalAnything: AuthConfig = ['user', 'secret:*', 'none']
    void bare
    void optionalUser
    void optionalAnything
  })

  it('rejects "none" as a list of one — a bare "none" says the same thing', () => {
    // @ts-expect-error "none" needs a credentialed mode before it
    const only: AuthConfig = ['none']
    void only
  })

  it('rejects modes placed after "none", which can never be reached', () => {
    // @ts-expect-error "none" matches every request, so nothing follows it
    const unreachable: AuthConfig = ['none', 'user']
    void unreachable
    // @ts-expect-error same, with the trailing entry in final position
    const sandwiched: AuthConfig = ['user', 'none', 'secret']
    void sandwiched
  })

  it('rejects a repeated "none"', () => {
    // @ts-expect-error only the last entry may be "none"
    const twice: AuthConfig = ['user', 'none', 'none']
    void twice
  })

  it('is the type of the `auth` option', () => {
    expectTypeOf<WithSupabaseConfig['auth']>().toEqualTypeOf<
      AuthConfig | undefined
    >()
  })
})

describe('JWTClaims', () => {
  it('types the claims Supabase Auth issues', () => {
    expectTypeOf<JWTClaims['aal']>().toEqualTypeOf<
      'aal1' | 'aal2' | 'aal3' | undefined
    >()
    expectTypeOf<JWTClaims['is_anonymous']>().toEqualTypeOf<
      boolean | undefined
    >()
    expectTypeOf<JWTClaims['session_id']>().toEqualTypeOf<string | undefined>()
    expectTypeOf<JWTClaims['client_id']>().toEqualTypeOf<string | undefined>()
    expectTypeOf<JWTClaims['scope']>().toEqualTypeOf<string | undefined>()
    expectTypeOf<JWTClaims['nbf']>().toEqualTypeOf<number | undefined>()
    expectTypeOf<JWTClaims['jti']>().toEqualTypeOf<string | undefined>()
    expectTypeOf<JWTClaims['phone']>().toEqualTypeOf<string | undefined>()
  })

  it('accepts a Supabase Auth OAuth access token payload', () => {
    const claims: JWTClaims = {
      sub: '00000000-0000-0000-0000-000000000000',
      iss: 'https://ref.supabase.co/auth/v1',
      aud: 'authenticated',
      exp: 1,
      iat: 0,
      role: 'authenticated',
      email: 'user@example.com',
      phone: '',
      aal: 'aal2',
      amr: [
        { method: 'password', timestamp: 0 },
        { method: 'totp', timestamp: 1 },
      ],
      session_id: '11111111-1111-1111-1111-111111111111',
      is_anonymous: false,
      client_id: '22222222-2222-2222-2222-222222222222',
      scope: 'openid email',
      app_metadata: { provider: 'email' },
      user_metadata: {},
    }
    void claims
  })

  it('still reaches custom claims through the index signature', () => {
    expectTypeOf<JWTClaims['tenant_id']>().toEqualTypeOf<unknown>()
  })
})
