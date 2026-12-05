import {
  createLocalJWKSet,
  createRemoteJWKSet,
  customFetch,
  exportJWK,
  generateKeyPair,
  generateSecret,
  jwksCache,
  SignJWT,
} from 'jose'
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import type { JSONWebKeySet } from 'jose'

import type { Credentials, SupabaseEnv } from '../types.js'
import { verifyCredentials } from './verify-credentials.js'
import { _resetAllowDeprecationWarned } from './utils/deprecation.js'
import {
  InvalidApiKeyError,
  InvalidCredentialsError,
  InvalidJwtError,
  JwksFetchFailedError,
  JwksNotConfiguredError,
  MissingCredentialsError,
  NoKeysConfiguredError,
  UnusableCredentialError,
} from '../errors.js'

function makeEnv(overrides?: Partial<SupabaseEnv>): Partial<SupabaseEnv> {
  return {
    url: 'https://test.supabase.co',
    publishableKeys: { default: 'sb_publishable_xyz' },
    secretKeys: { default: 'sb_secret_xyz' },
    jwks: null,
    ...overrides,
  }
}

describe('verifyCredentials', () => {
  describe('none mode', () => {
    it('succeeds with no credentials and keyName is null', async () => {
      const creds: Credentials = { token: null, apikey: null }
      const result = await verifyCredentials(creds, {
        auth: 'none',
        env: makeEnv(),
      })
      expect(result.error).toBeNull()
      expect(result.data!.authMode).toBe('none')
      expect(result.data!.keyName).toBeNull()
    })
  })

  describe('publishable mode', () => {
    it('succeeds with valid publishable key and returns default keyName', async () => {
      const creds: Credentials = {
        token: null,
        apikey: 'sb_publishable_xyz',
      }
      const result = await verifyCredentials(creds, {
        auth: 'publishable',
        env: makeEnv(),
      })
      expect(result.error).toBeNull()
      expect(result.data!.authMode).toBe('publishable')
      expect(result.data!.keyName).toBe('default')
    })

    it('fails with invalid key', async () => {
      const creds: Credentials = { token: null, apikey: 'wrong_key' }
      const result = await verifyCredentials(creds, {
        auth: 'publishable',
        env: makeEnv(),
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(InvalidApiKeyError)
    })

    it('only matches default key when bare publishable is used', async () => {
      const env = makeEnv({
        publishableKeys: {
          default: 'sb_publishable_default',
          web: 'sb_publishable_web',
        },
      })
      const creds: Credentials = { token: null, apikey: 'sb_publishable_web' }
      const result = await verifyCredentials(creds, {
        auth: 'publishable',
        env,
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(InvalidApiKeyError)
    })

    it('matches named key with colon syntax and returns keyName', async () => {
      const env = makeEnv({
        publishableKeys: {
          web: 'sb_publishable_web',
          mobile: 'sb_publishable_mobile',
        },
      })
      const creds: Credentials = { token: null, apikey: 'sb_publishable_web' }
      const result = await verifyCredentials(creds, {
        auth: 'publishable:web',
        env,
      })
      expect(result.error).toBeNull()
      expect(result.data!.keyName).toBe('web')
    })

    it('rejects wrong named key', async () => {
      const env = makeEnv({
        publishableKeys: {
          web: 'sb_publishable_web',
          mobile: 'sb_publishable_mobile',
        },
      })
      const creds: Credentials = {
        token: null,
        apikey: 'sb_publishable_mobile',
      }
      const result = await verifyCredentials(creds, {
        auth: 'publishable:web',
        env,
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(InvalidApiKeyError)
    })

    it('rejects wrong named key type', async () => {
      const env = makeEnv({
        publishableKeys: {
          web: 'sb_publishable_web',
          mobile: 'sb_publishable_mobile',
        },
      })
      const creds: Credentials = { token: null, apikey: 'sb_publishable_web' }
      const result = await verifyCredentials(creds, {
        auth: 'secret:web',
        env,
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(NoKeysConfiguredError)
    })

    it('matches any key with wildcard syntax', async () => {
      const env = makeEnv({
        publishableKeys: {
          web: 'sb_publishable_web',
          mobile: 'sb_publishable_mobile',
        },
      })
      const creds: Credentials = {
        token: null,
        apikey: 'sb_publishable_mobile',
      }
      const result = await verifyCredentials(creds, {
        auth: 'publishable:*',
        env,
      })
      expect(result.error).toBeNull()
      expect(result.data!.authMode).toBe('publishable')
    })

    it('wildcard returns correct keyName for non-first key', async () => {
      const env = makeEnv({
        publishableKeys: {
          default: 'sb_publishable_default',
          web: 'sb_publishable_web',
          mobile: 'sb_publishable_mobile',
        },
      })
      const creds: Credentials = {
        token: null,
        apikey: 'sb_publishable_mobile',
      }
      const result = await verifyCredentials(creds, {
        auth: 'publishable:*',
        env,
      })
      expect(result.error).toBeNull()
      expect(result.data!.keyName).toBe('mobile')
    })
  })

  describe('secret mode', () => {
    it('succeeds with valid secret key and returns default keyName', async () => {
      const creds: Credentials = { token: null, apikey: 'sb_secret_xyz' }
      const result = await verifyCredentials(creds, {
        auth: 'secret',
        env: makeEnv(),
      })
      expect(result.error).toBeNull()
      expect(result.data!.authMode).toBe('secret')
      expect(result.data!.keyName).toBe('default')
    })

    it('fails with invalid secret key', async () => {
      const creds: Credentials = { token: null, apikey: 'wrong_secret' }
      const result = await verifyCredentials(creds, {
        auth: 'secret',
        env: makeEnv(),
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(InvalidApiKeyError)
    })

    it('only matches default key when bare secret is used', async () => {
      const env = makeEnv({
        secretKeys: { default: 'sb_secret_default', web: 'sb_secret_web' },
      })
      const creds: Credentials = { token: null, apikey: 'sb_secret_web' }
      const result = await verifyCredentials(creds, {
        auth: 'secret',
        env,
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(InvalidApiKeyError)
    })

    it('matches secret named key with colon syntax and returns keyName', async () => {
      const env = makeEnv({
        secretKeys: { web: 'sb_secret_web', mobile: 'sb_secret_mobile' },
      })
      const creds: Credentials = { token: null, apikey: 'sb_secret_web' }
      const result = await verifyCredentials(creds, {
        auth: 'secret:web',
        env,
      })
      expect(result.error).toBeNull()
      expect(result.data!.keyName).toBe('web')
    })

    it('rejects wrong secret named key', async () => {
      const env = makeEnv({
        secretKeys: { web: 'sb_secret_web', mobile: 'sb_secret_mobile' },
      })
      const creds: Credentials = { token: null, apikey: 'sb_secret_mobile' }
      const result = await verifyCredentials(creds, {
        auth: 'secret:web',
        env,
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(InvalidApiKeyError)
    })

    it('rejects wrong secret named key type', async () => {
      const env = makeEnv({
        secretKeys: { web: 'sb_secret_web', mobile: 'sb_secret_mobile' },
      })
      const creds: Credentials = { token: null, apikey: 'sb_secret_web' }
      const result = await verifyCredentials(creds, {
        auth: 'publishable:web',
        env,
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(NoKeysConfiguredError)
    })

    it('matches any key with wildcard syntax', async () => {
      const env = makeEnv({
        secretKeys: { web: 'sb_secret_web', mobile: 'sb_secret_mobile' },
      })
      const creds: Credentials = { token: null, apikey: 'sb_secret_mobile' }
      const result = await verifyCredentials(creds, {
        auth: 'secret:*',
        env,
      })
      expect(result.error).toBeNull()
      expect(result.data!.authMode).toBe('secret')
    })

    it('wildcard returns correct keyName for non-first key', async () => {
      const env = makeEnv({
        secretKeys: {
          default: 'sb_secret_default',
          web: 'sb_secret_web',
          mobile: 'sb_secret_mobile',
        },
      })
      const creds: Credentials = { token: null, apikey: 'sb_secret_mobile' }
      const result = await verifyCredentials(creds, {
        auth: 'secret:*',
        env,
      })
      expect(result.error).toBeNull()
      expect(result.data!.keyName).toBe('mobile')
    })
  })

  describe('user mode', () => {
    let jwks: JSONWebKeySet
    let validTokens: string[]
    let privateKey: CryptoKey
    let jwtSecret: CryptoKey | Uint8Array<ArrayBufferLike>

    beforeAll(async () => {
      const keyPair = await generateKeyPair('RS256')
      privateKey = keyPair.privateKey
      const publicJwk = await exportJWK(keyPair.publicKey)
      publicJwk.alg = 'RS256'
      publicJwk.use = 'sig'
      publicJwk.kid = 'asymmetric-key-id'

      jwtSecret = await generateSecret('HS256', {
        extractable: true,
      })
      const symmetricJwk = await exportJWK(jwtSecret)
      symmetricJwk.alg = 'HS256'
      symmetricJwk.kid = 'symmetric-shared-secret-key-id'

      jwks = { keys: [publicJwk, symmetricJwk] }

      const getValidToken = async (
        key: CryptoKey | Uint8Array<ArrayBufferLike>,
        alg: string,
        kid: string,
      ) =>
        await new SignJWT({
          sub: 'user-123',
          role: 'authenticated',
          email: 'test@example.com',
        })
          .setProtectedHeader({ alg, kid })
          .setIssuedAt()
          .setExpirationTime('1h')
          .sign(key)

      validTokens = [
        await getValidToken(privateKey, publicJwk.alg, publicJwk.kid),
        await getValidToken(jwtSecret, symmetricJwk.alg, symmetricJwk.kid),
      ]
    })

    it('succeeds with valid JWT', async () => {
      for (let index = 0; index < validTokens.length; index++) {
        const token = validTokens[index]
        const creds: Credentials = { token, apikey: null }
        const result = await verifyCredentials(creds, {
          auth: 'user',
          env: makeEnv({ jwks }),
        })
        expect(result.error).toBeNull()
        expect(result.data!.authMode).toBe('user')
        expect(result.data!.keyName).toBeNull()
        expect(result.data!.userClaims!.id).toBe('user-123')
        expect(result.data!.userClaims!.email).toBe('test@example.com')
        expect(result.data!.jwtClaims!.sub).toBe('user-123')
        expect(result.data!.token).toBe(token)
      }
    })

    it('succeeds when JWT audience and issuer match configured values', async () => {
      const token = await new SignJWT({ sub: 'user-123' })
        .setProtectedHeader({ alg: 'RS256', kid: 'asymmetric-key-id' })
        .setAudience('https://test.supabase.co')
        .setIssuer('https://test.supabase.co/auth/v1')
        .setIssuedAt()
        .setExpirationTime('1h')
        .sign(privateKey)

      const result = await verifyCredentials(
        { token, apikey: null },
        {
          auth: 'user',
          audience: 'https://test.supabase.co',
          issuer: 'https://test.supabase.co/auth/v1',
          env: makeEnv({ jwks }),
        },
      )

      expect(result.error).toBeNull()
      expect(result.data!.jwtClaims!.aud).toBe('https://test.supabase.co')
      expect(result.data!.jwtClaims!.iss).toBe(
        'https://test.supabase.co/auth/v1',
      )
    })

    it.each([
      {
        option: 'audience',
        claim: 'aud',
        audience: 'https://wrong.supabase.co',
        issuer: 'https://test.supabase.co/auth/v1',
      },
      {
        option: 'issuer',
        claim: 'iss',
        audience: 'https://test.supabase.co',
        issuer: 'https://wrong.supabase.co/auth/v1',
      },
    ])(
      'names the "$claim" claim when the configured $option does not match',
      async ({ option, claim, audience, issuer }) => {
        const token = await new SignJWT({ sub: 'user-123' })
          .setProtectedHeader({ alg: 'RS256', kid: 'asymmetric-key-id' })
          .setAudience('https://test.supabase.co')
          .setIssuer('https://test.supabase.co/auth/v1')
          .setIssuedAt()
          .setExpirationTime('1h')
          .sign(privateKey)

        const result = await verifyCredentials(
          { token, apikey: null },
          {
            auth: 'user',
            audience,
            issuer,
            env: makeEnv({ jwks }),
          },
        )

        expect(result.error).not.toBeNull()
        expect(result.error!.code).toBe(InvalidJwtError)
        expect(result.error!.message).toContain(
          `its "${claim}" claim does not match the configured ${option}`,
        )
        expect(result.error!.hint).toContain(`"${option}" option`)
        expect(result.error!.hint).not.toContain('server clock')
        // Neither the token's claim values nor the configured value leave the server.
        expect(result.error!.message).not.toContain('supabase.co')
        expect(result.error!.hint).not.toContain('wrong.supabase.co')
        expect(result.error!.hint).not.toContain('test.supabase.co')
      },
    )

    it.each([
      { option: 'audience', claim: 'aud' },
      { option: 'issuer', claim: 'iss' },
    ])(
      'names the "$claim" claim when the token has none and $option is configured',
      async ({ option, claim }) => {
        const token = await new SignJWT({ sub: 'user-123' })
          .setProtectedHeader({ alg: 'RS256', kid: 'asymmetric-key-id' })
          .setIssuedAt()
          .setExpirationTime('1h')
          .sign(privateKey)

        const result = await verifyCredentials(
          { token, apikey: null },
          {
            auth: 'user',
            [option]: 'https://test.supabase.co',
            env: makeEnv({ jwks }),
          },
        )

        expect(result.error).not.toBeNull()
        expect(result.error!.code).toBe(InvalidJwtError)
        expect(result.error!.message).toContain(
          `it has no "${claim}" claim, but an ${option} is configured`,
        )
        expect(result.error!.hint).toContain(`"${option}" option`)
      },
    )

    it('names the "nbf" claim and points at the clock when the token is not yet valid', async () => {
      const token = await new SignJWT({ sub: 'user-123' })
        .setProtectedHeader({ alg: 'RS256', kid: 'asymmetric-key-id' })
        .setIssuedAt()
        .setNotBefore('1h')
        .setExpirationTime('2h')
        .sign(privateKey)

      const result = await verifyCredentials(
        { token, apikey: null },
        { auth: 'user', env: makeEnv({ jwks }) },
      )

      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(InvalidJwtError)
      expect(result.error!.message).toContain(
        'its "nbf" claim is in the future',
      )
      expect(result.error!.hint).toContain('server clock')
      expect(result.error!.hint).not.toContain('"audience"')
      expect(result.error!.hint).not.toContain('"issuer"')
    })

    it('names the "nbf" claim as malformed when it is not a number', async () => {
      // jose types `nbf` as a number; the cast sends what a hand-built token can carry.
      const token = await new SignJWT({
        sub: 'user-123',
        nbf: 'soon' as unknown as number,
      })
        .setProtectedHeader({ alg: 'RS256', kid: 'asymmetric-key-id' })
        .setIssuedAt()
        .setExpirationTime('1h')
        .sign(privateKey)

      const result = await verifyCredentials(
        { token, apikey: null },
        { auth: 'user', env: makeEnv({ jwks }) },
      )

      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(InvalidJwtError)
      expect(result.error!.message).toContain('its "nbf" claim is malformed')
      expect(result.error!.message).not.toContain('in the future')
      expect(result.error!.hint).not.toContain('server clock')
    })

    it('names any other claim jose rejects as malformed', async () => {
      // jose types `iat` as a number; the cast sends what a hand-built token can carry.
      const token = await new SignJWT({
        sub: 'user-123',
        iat: 'not-a-number' as unknown as number,
      })
        .setProtectedHeader({ alg: 'RS256', kid: 'asymmetric-key-id' })
        .setExpirationTime('1h')
        .sign(privateKey)

      const result = await verifyCredentials(
        { token, apikey: null },
        { auth: 'user', env: makeEnv({ jwks }) },
      )

      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(InvalidJwtError)
      expect(result.error!.message).toContain('its "iat" claim is malformed')
      expect(result.error!.hint).not.toContain('server clock')
    })

    it.each([
      ['audience', ''],
      ['issuer', ''],
      ['audience', ['']],
      ['issuer', ['']],
      ['audience', []],
      ['issuer', []],
    ])('fails when JWT %s option is empty', async (field, value) => {
      const token = await new SignJWT({ sub: 'user-123' })
        .setProtectedHeader({ alg: 'RS256', kid: 'asymmetric-key-id' })
        .setAudience('https://test.supabase.co')
        .setIssuer('https://test.supabase.co/auth/v1')
        .setIssuedAt()
        .setExpirationTime('1h')
        .sign(privateKey)

      const result = await verifyCredentials(
        { token, apikey: null },
        {
          auth: 'user',
          [field]: value,
          env: makeEnv({ jwks }),
        },
      )

      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(InvalidJwtError)
      expect(result.error!.message).toContain(
        `the configured "${field}" option is empty`,
      )
    })

    it('supports audience and issuer validation with symmetric HS256 keys', async () => {
      const token = await new SignJWT({ sub: 'user-123' })
        .setProtectedHeader({
          alg: 'HS256',
          kid: 'symmetric-shared-secret-key-id',
        })
        .setAudience('https://test.supabase.co')
        .setIssuer('https://test.supabase.co/auth/v1')
        .setIssuedAt()
        .setExpirationTime('1h')
        .sign(jwtSecret)

      const matchResult = await verifyCredentials(
        { token, apikey: null },
        {
          auth: 'user',
          audience: 'https://test.supabase.co',
          issuer: 'https://test.supabase.co/auth/v1',
          env: makeEnv({ jwks }),
        },
      )
      expect(matchResult.error).toBeNull()

      const mismatchResult = await verifyCredentials(
        { token, apikey: null },
        {
          auth: 'user',
          audience: 'https://other.supabase.co',
          env: makeEnv({ jwks }),
        },
      )
      expect(mismatchResult.error).not.toBeNull()
      expect(mismatchResult.error!.code).toBe(InvalidJwtError)
    })

    it('fails with invalid JWT', async () => {
      const creds: Credentials = { token: 'invalid.jwt.token', apikey: null }
      const result = await verifyCredentials(creds, {
        auth: 'user',
        env: makeEnv({ jwks }),
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(InvalidJwtError)
    })

    it('fails with no token', async () => {
      const creds: Credentials = { token: null, apikey: null }
      const result = await verifyCredentials(creds, {
        auth: 'user',
        env: makeEnv({ jwks }),
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(MissingCredentialsError)
    })

    it('fails with expired JWT', async () => {
      const { privateKey, publicKey } = await generateKeyPair('RS256')
      const publicJwk = await exportJWK(publicKey)
      publicJwk.alg = 'RS256'
      publicJwk.use = 'sig'
      const expiredJwks = { keys: [publicJwk] }

      const expiredToken = await new SignJWT({ sub: 'user-123' })
        .setProtectedHeader({ alg: 'RS256' })
        .setIssuedAt(Math.floor(Date.now() / 1000) - 7200)
        .setExpirationTime(Math.floor(Date.now() / 1000) - 3600)
        .sign(privateKey)

      const creds: Credentials = { token: expiredToken, apikey: null }
      const result = await verifyCredentials(creds, {
        auth: 'user',
        env: makeEnv({ jwks: expiredJwks }),
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(InvalidJwtError)
    })
  })

  describe('user mode without a JWKS source', () => {
    // `resolveEnv` falls back from a null `jwks` override to the env vars and
    // then to the well-known endpoint derived from the project URL, so the env
    // vars are stubbed empty and the URL is the Docker-internal gateway of a
    // self-hosted stack, which the transport rule rejects. That is the
    // realistic "no JWKS anywhere" setup.
    beforeEach(() => {
      vi.stubEnv('SUPABASE_JWKS', '')
      vi.stubEnv('SUPABASE_JWKS_URL', '')
      vi.stubEnv('SUPABASE_PUBLIC_URL', '')
    })

    afterEach(() => {
      vi.unstubAllEnvs()
    })

    const noJwksEnv = () => makeEnv({ url: 'http://kong:8000' })

    it('fails 500 JWKS_NOT_CONFIGURED when a user token is present', async () => {
      const creds: Credentials = { token: 'some.jwt.token', apikey: null }
      const result = await verifyCredentials(creds, {
        auth: 'user',
        env: noJwksEnv(),
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(JwksNotConfiguredError)
      expect(result.error!.status).toBe(500)
      expect(result.error!.message).toContain('JWKS')
      expect(result.error!.hint).toContain('SUPABASE_JWKS_URL')
    })

    it('fails 401 when no token is present', async () => {
      // Missing credentials are the caller's problem and are reported before
      // missing configuration.
      const creds: Credentials = { token: null, apikey: null }
      const result = await verifyCredentials(creds, {
        auth: 'user',
        env: noJwksEnv(),
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(MissingCredentialsError)
      expect(result.error!.status).toBe(401)
    })

    it('fails 401 UNUSABLE_CREDENTIAL for an sb_* value in the Authorization slot', async () => {
      // An API key can never pass user mode, JWKS or not. The header arrived
      // but carried no user credential, so this is the same class of failure
      // as sending nothing — and the hint says which mistake was made.
      const creds: Credentials = { token: 'sb_secret_xyz', apikey: null }
      const result = await verifyCredentials(creds, {
        auth: 'user',
        env: noJwksEnv(),
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(UnusableCredentialError)
      expect(result.error!.status).toBe(401)
      expect(result.error!.message).toContain('sb_* API key')
      expect(result.error!.hint).toContain('an API key can never satisfy it')
      expect(result.error!.details!.received).toMatchObject({
        authorization: 'api-key',
      })
    })

    it('fails 401 UNUSABLE_CREDENTIAL when supabase-js sends the key in both headers', async () => {
      // supabase-js puts the publishable key in `apikey` *and* `Authorization`,
      // so an unauthenticated browser call arrives with a key in each slot.
      // A user-only endpoint reads neither: reporting INVALID_API_KEY would
      // send the caller checking their project's keys for a mismatch that
      // isn't there. The code has to carry that on its own, because
      // `errors: { detailed: false }` strips the hint.
      const creds: Credentials = {
        token: 'sb_publishable_xyz',
        apikey: 'sb_publishable_xyz',
      }
      const result = await verifyCredentials(creds, {
        auth: 'user',
        env: noJwksEnv(),
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(UnusableCredentialError)
      expect(result.error!.status).toBe(401)
      expect(result.error!.hint).toContain('supabase-js')
      expect(result.error!.details!.received).toMatchObject({
        authorization: 'api-key',
        apikey: 'publishable',
      })
    })

    it('fails 401 UNUSABLE_CREDENTIAL for an apikey header alone on a user-only endpoint', async () => {
      const creds: Credentials = { token: null, apikey: 'sb_publishable_xyz' }
      const result = await verifyCredentials(creds, {
        auth: 'user',
        env: noJwksEnv(),
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(UnusableCredentialError)
      expect(result.error!.status).toBe(401)
    })

    it('still reports INVALID_API_KEY when a mode does read API keys', async () => {
      // The key really did fail a lookup here, so naming the configured keys
      // is the right next step.
      const creds: Credentials = {
        token: 'sb_publishable_nope',
        apikey: 'sb_publishable_nope',
      }
      const result = await verifyCredentials(creds, {
        auth: ['user', 'publishable'],
        env: noJwksEnv(),
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(InvalidApiKeyError)
      expect(result.error!.status).toBe(401)
    })

    it('another matching mode still wins over the config error', async () => {
      const creds: Credentials = {
        token: 'some.jwt.token',
        apikey: 'sb_publishable_xyz',
      }
      const result = await verifyCredentials(creds, {
        auth: ['user', 'publishable'],
        env: noJwksEnv(),
      })
      expect(result.error).toBeNull()
      expect(result.data!.authMode).toBe('publishable')
    })

    it('fails 500 in a mode array when nothing else matches', async () => {
      const creds: Credentials = { token: 'some.jwt.token', apikey: null }
      const result = await verifyCredentials(creds, {
        auth: ['user', 'publishable'],
        env: noJwksEnv(),
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(JwksNotConfiguredError)
      expect(result.error!.status).toBe(500)
    })

    it('fails 401 when user mode is not among the allowed modes', async () => {
      const creds: Credentials = { token: 'some.jwt.token', apikey: null }
      const result = await verifyCredentials(creds, {
        auth: 'publishable',
        env: noJwksEnv(),
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(InvalidCredentialsError)
      expect(result.error!.status).toBe(401)
    })
  })

  describe('user mode with remote JWKS URL', () => {
    let jwks: JSONWebKeySet
    let validTokens: string[]
    let fetchMock: ReturnType<typeof vi.fn>

    beforeAll(async () => {
      // Asymmetric JWK
      const { privateKey, publicKey } = await generateKeyPair('RS256')
      const publicJwk = await exportJWK(publicKey)
      publicJwk.alg = 'RS256'
      publicJwk.use = 'sig'
      publicJwk.kid = 'remote-key-1'

      // Symmetric Shared Secret JWK
      const jwtSecret = await generateSecret('HS256', {
        extractable: true,
      })
      const symmetricJwk = await exportJWK(jwtSecret)
      symmetricJwk.alg = 'HS256'
      symmetricJwk.kid = 'remote-key-2'

      jwks = { keys: [publicJwk, symmetricJwk] }

      const getValidToken = async (
        key: CryptoKey | Uint8Array<ArrayBufferLike>,
        alg: string,
        kid: string,
      ) =>
        await new SignJWT({
          sub: 'user-remote',
          role: 'authenticated',
          email: 'test@example.com',
        })
          .setProtectedHeader({ alg, kid })
          .setIssuedAt()
          .setExpirationTime('1h')
          .sign(key)

      validTokens = [
        await getValidToken(privateKey, publicJwk.alg, publicJwk.kid),
        await getValidToken(jwtSecret, symmetricJwk.alg, symmetricJwk.kid),
      ]
    })

    beforeEach(() => {
      fetchMock = vi.fn(
        async () =>
          new Response(JSON.stringify(jwks), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
      )
      vi.stubGlobal('fetch', fetchMock)
    })

    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it('fetches keys from the URL and verifies a valid JWT', async () => {
      for (let index = 0; index < validTokens.length; index++) {
        const token = validTokens[index]
        const creds: Credentials = { token, apikey: null }
        const result = await verifyCredentials(creds, {
          auth: 'user',
          env: makeEnv({
            jwks: new URL(
              'https://jwks-fetch-success.example/auth/v1/.well-known/jwks.json',
            ),
          }),
        })
        expect(result.error).toBeNull()
        expect(result.data!.userClaims!.id).toBe('user-remote')
        expect(fetchMock).toHaveBeenCalledTimes(1)
      }
    })

    it('reuses the cached resolver for the same URL across requests', async () => {
      // Distinct URL so jose's per-resolver cooldown is fresh for this test
      const jwksUrl = new URL('https://jwks-cache.example/jwks.json')
      for (let index = 0; index < validTokens.length; index++) {
        const token = validTokens[index]

        const creds: Credentials = { token, apikey: null }

        const first = await verifyCredentials(creds, {
          auth: 'user',
          env: makeEnv({ jwks: jwksUrl }),
        })
        const second = await verifyCredentials(creds, {
          auth: 'user',
          env: makeEnv({ jwks: jwksUrl }),
        })

        expect(first.error).toBeNull()
        expect(second.error).toBeNull()
        // jose's cooldownDuration (default 30s) keeps the second call from re-fetching.
        // What we're guarding against is *re-creating* the resolver on every request,
        // which would re-fetch every time.
        expect(fetchMock).toHaveBeenCalledTimes(1)
      }
    })

    it('rejects an invalid JWT verified against the remote JWKS', async () => {
      const creds: Credentials = { token: 'garbage.jwt.token', apikey: null }
      const result = await verifyCredentials(creds, {
        auth: 'user',
        env: makeEnv({
          jwks: new URL('https://jwks-bad-token.example/jwks.json'),
        }),
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(InvalidJwtError)
    })

    it('rejects when the remote JWKS endpoint fails', async () => {
      fetchMock.mockResolvedValueOnce(new Response('boom', { status: 500 }))
      const creds: Credentials = { token: validTokens.at(0)!, apikey: null }
      const result = await verifyCredentials(creds, {
        auth: 'user',
        env: makeEnv({
          jwks: new URL('https://jwks-server-error.example/jwks.json'),
        }),
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(JwksFetchFailedError)
    })

    it('replaces the cached resolver when the URL changes', async () => {
      // Second tenant with its own keypair. The resolver cache is single-slot
      // keyed by URL string; if a refactor breaks that comparison, the second
      // verify would (incorrectly) reuse the first URL's resolver and fail.
      const keyPairB = await generateKeyPair('RS256')
      const publicJwkB = await exportJWK(keyPairB.publicKey)
      publicJwkB.alg = 'RS256'
      publicJwkB.use = 'sig'
      publicJwkB.kid = 'remote-key-b'
      const jwksB: JSONWebKeySet = { keys: [publicJwkB] }
      const tokenB = await new SignJWT({
        sub: 'user-remote-b',
        role: 'authenticated',
      })
        .setProtectedHeader({ alg: 'RS256', kid: 'remote-key-b' })
        .setIssuedAt()
        .setExpirationTime('1h')
        .sign(keyPairB.privateKey)

      const urlA = new URL('https://jwks-switch-a.example/jwks.json')
      const urlB = new URL('https://jwks-switch-b.example/jwks.json')

      fetchMock.mockImplementation(async (input: URL | string) => {
        const href = input instanceof URL ? input.href : String(input)
        const body = href === urlB.href ? jwksB : jwks
        return new Response(JSON.stringify(body), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      })

      const tokenA = validTokens.at(0)! // matches 'RS256' token
      const a = await verifyCredentials(
        { token: tokenA, apikey: null },
        { auth: 'user', env: makeEnv({ jwks: urlA }) },
      )
      const b = await verifyCredentials(
        { token: tokenB, apikey: null },
        { auth: 'user', env: makeEnv({ jwks: urlB }) },
      )

      expect(a.error).toBeNull()
      expect(a.data!.userClaims!.id).toBe('user-remote')
      expect(b.error).toBeNull()
      expect(b.data!.userClaims!.id).toBe('user-remote-b')
      expect(fetchMock).toHaveBeenCalledTimes(2)
    })

    it('fetches the key set before verifying an HS256 token on a cold resolver', async () => {
      // A URL no other test uses, so this resolver has never fetched. The
      // HS256 token is the first request it sees; nothing else warms the cache.
      const jwksUrl = new URL('https://jwks-cold-hs256.example/jwks.json')
      const hs256Token = validTokens.at(1)! // matches the 'HS256' token

      const result = await verifyCredentials(
        { token: hs256Token, apikey: null },
        { auth: 'user', env: makeEnv({ jwks: jwksUrl }) },
      )

      expect(result.error).toBeNull()
      expect(result.data!.userClaims!.id).toBe('user-remote')
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('reports a missing HS256 key only after fetching the remote key set', async () => {
      // The remote key set carries only the asymmetric key.
      fetchMock.mockImplementation(
        async () =>
          new Response(JSON.stringify({ keys: [jwks.keys[0]] }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
      )

      const result = await verifyCredentials(
        { token: validTokens.at(1)!, apikey: null },
        {
          auth: 'user',
          env: makeEnv({
            jwks: new URL('https://jwks-cold-hs256-missing.example/jwks.json'),
          }),
        },
      )

      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(InvalidJwtError)
      expect(result.error!.message).toContain('no HS256 key')
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('reports a JWKS fetch failure for an HS256 token on a cold resolver', async () => {
      fetchMock.mockResolvedValueOnce(new Response('boom', { status: 500 }))

      const result = await verifyCredentials(
        { token: validTokens.at(1)!, apikey: null },
        {
          auth: 'user',
          env: makeEnv({
            jwks: new URL('https://jwks-cold-hs256-error.example/jwks.json'),
          }),
        },
      )

      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(JwksFetchFailedError)
    })

    it('refetches the key set for an HS256 token with an unknown kid once the cooldown has passed', async () => {
      // A URL no other test uses, so this resolver starts cold.
      const jwksUrl = new URL('https://jwks-hs256-rotation.example/jwks.json')

      // The key the project rotates to. Its kid is not in the fixture key set.
      const rotatedSecret = await generateSecret('HS256', { extractable: true })
      const rotatedJwk = await exportJWK(rotatedSecret)
      rotatedJwk.alg = 'HS256'
      rotatedJwk.kid = 'remote-key-3'
      const rotatedToken = await new SignJWT({
        sub: 'user-rotated',
        role: 'authenticated',
      })
        .setProtectedHeader({ alg: 'HS256', kid: 'remote-key-3' })
        .setIssuedAt()
        .setExpirationTime('1h')
        .sign(rotatedSecret)

      // jose gates refetches on Date.now(): a 30s cooldown after each fetch.
      vi.useFakeTimers({ toFake: ['Date'] })
      try {
        const before = await verifyCredentials(
          { token: validTokens.at(1)!, apikey: null },
          { auth: 'user', env: makeEnv({ jwks: jwksUrl }) },
        )
        expect(before.error).toBeNull()
        expect(fetchMock).toHaveBeenCalledTimes(1)

        // The endpoint now serves only the rotated key.
        fetchMock.mockImplementation(
          async () =>
            new Response(JSON.stringify({ keys: [rotatedJwk] }), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            }),
        )
        vi.setSystemTime(Date.now() + 31_000)

        const after = await verifyCredentials(
          { token: rotatedToken, apikey: null },
          { auth: 'user', env: makeEnv({ jwks: jwksUrl }) },
        )

        expect(after.error).toBeNull()
        expect(after.data!.userClaims!.id).toBe('user-rotated')
        expect(fetchMock).toHaveBeenCalledTimes(2)
      } finally {
        vi.useRealTimers()
      }
    })

    it('does not refetch for an unknown HS256 kid while the resolver is cooling down', async () => {
      const jwksUrl = new URL('https://jwks-hs256-cooldown.example/jwks.json')
      const unknownKidToken = await new SignJWT({ sub: 'user-unknown' })
        .setProtectedHeader({ alg: 'HS256', kid: 'remote-key-never-published' })
        .setIssuedAt()
        .setExpirationTime('1h')
        .sign(await generateSecret('HS256', { extractable: true }))

      const warm = await verifyCredentials(
        { token: validTokens.at(1)!, apikey: null },
        { auth: 'user', env: makeEnv({ jwks: jwksUrl }) },
      )
      expect(warm.error).toBeNull()

      // Same instant as the fetch above, so the cooldown is still in force.
      const result = await verifyCredentials(
        { token: unknownKidToken, apikey: null },
        { auth: 'user', env: makeEnv({ jwks: jwksUrl }) },
      )

      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(InvalidJwtError)
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('refetches a stale key set before verifying an HS256 token', async () => {
      const jwksUrl = new URL('https://jwks-hs256-stale.example/jwks.json')

      vi.useFakeTimers({ toFake: ['Date'] })
      try {
        const first = await verifyCredentials(
          { token: validTokens.at(1)!, apikey: null },
          { auth: 'user', env: makeEnv({ jwks: jwksUrl }) },
        )
        expect(first.error).toBeNull()
        expect(fetchMock).toHaveBeenCalledTimes(1)

        // Past jose's 10 minute cache max-age.
        vi.setSystemTime(Date.now() + 601_000)

        const second = await verifyCredentials(
          { token: validTokens.at(1)!, apikey: null },
          { auth: 'user', env: makeEnv({ jwks: jwksUrl }) },
        )

        expect(second.error).toBeNull()
        expect(fetchMock).toHaveBeenCalledTimes(2)
      } finally {
        vi.useRealTimers()
      }
    })
  })

  describe('user mode with a caller-owned key resolver', () => {
    let jwks: JSONWebKeySet
    let asymmetricToken: string
    let symmetricToken: string
    let secret: CryptoKey | Uint8Array<ArrayBufferLike>
    let globalFetch: ReturnType<typeof vi.fn>

    const jwksResponse = () =>
      new Response(JSON.stringify(jwks), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })

    beforeAll(async () => {
      const { privateKey, publicKey } = await generateKeyPair('ES256')
      const publicJwk = await exportJWK(publicKey)
      publicJwk.alg = 'ES256'
      publicJwk.use = 'sig'
      publicJwk.kid = 'own-key-1'

      secret = await generateSecret('HS256', { extractable: true })
      const symmetricJwk = await exportJWK(secret)
      symmetricJwk.alg = 'HS256'
      symmetricJwk.kid = 'own-key-2'

      jwks = { keys: [publicJwk, symmetricJwk] }

      const sign = (
        key: CryptoKey | Uint8Array<ArrayBufferLike>,
        alg: string,
        kid: string,
      ) =>
        new SignJWT({ sub: 'user-own', role: 'authenticated' })
          .setProtectedHeader({ alg, kid })
          .setIssuedAt()
          .setExpirationTime('1h')
          .sign(key)

      asymmetricToken = await sign(privateKey, 'ES256', 'own-key-1')
      symmetricToken = await sign(secret, 'HS256', 'own-key-2')
    })

    beforeEach(() => {
      globalFetch = vi.fn(async () => {
        throw new Error('the global fetch must not be used')
      })
      vi.stubGlobal('fetch', globalFetch)
    })

    afterEach(() => {
      vi.unstubAllGlobals()
    })

    const verify = (token: string, resolver: SupabaseEnv['jwks']) =>
      verifyCredentials(
        { token, apikey: null },
        { auth: 'user', env: makeEnv({ jwks: resolver }) },
      )

    it('verifies with a remote key set that uses its own fetch', async () => {
      const ownFetch = vi.fn(async () => jwksResponse())
      const resolver = createRemoteJWKSet(
        new URL('https://own-fetch.example/jwks.json'),
        { [customFetch]: ownFetch },
      )

      for (const token of [asymmetricToken, symmetricToken]) {
        const result = await verify(token, resolver)
        expect(result.error).toBeNull()
        expect(result.data!.userClaims!.id).toBe('user-own')
      }

      // One fetch through the caller's function, reused for the second token.
      expect(ownFetch).toHaveBeenCalledTimes(1)
      expect(globalFetch).not.toHaveBeenCalled()
    })

    it('verifies an HS256 token on a cold remote key set', async () => {
      const ownFetch = vi.fn(async () => jwksResponse())
      const resolver = createRemoteJWKSet(
        new URL('https://own-cold-hs256.example/jwks.json'),
        { [customFetch]: ownFetch },
      )

      const result = await verify(symmetricToken, resolver)

      expect(result.error).toBeNull()
      expect(ownFetch).toHaveBeenCalledTimes(1)
    })

    it('verifies from a caller-supplied cache without fetching', async () => {
      const ownFetch = vi.fn(async () => jwksResponse())
      const resolver = createRemoteJWKSet(
        new URL('https://own-cache.example/jwks.json'),
        {
          [customFetch]: ownFetch,
          [jwksCache]: { jwks, uat: Date.now() },
        },
      )

      const result = await verify(asymmetricToken, resolver)

      expect(result.error).toBeNull()
      expect(ownFetch).not.toHaveBeenCalled()
    })

    it('keeps resolvers apart: one failing does not fail the other', async () => {
      let release: (() => void) | undefined
      const hanging = createRemoteJWKSet(
        new URL('https://own-hanging.example/jwks.json'),
        {
          [customFetch]: () =>
            new Promise<Response>((_resolve, reject) => {
              release = () => reject(new Error('fetch rejected'))
            }),
        },
      )
      const working = createRemoteJWKSet(
        new URL('https://own-hanging.example/jwks.json'),
        { [customFetch]: async () => jwksResponse() },
      )

      const pending = verify(asymmetricToken, hanging)
      const result = await verify(asymmetricToken, working)
      expect(result.error).toBeNull()

      release!()
      const failed = await pending
      expect(failed.error!.code).toBe(JwksFetchFailedError)
      expect(failed.error!.status).toBe(500)
      expect(failed.error!.message).toContain('fetch rejected')
    })

    it('accepts a local key set function', async () => {
      const result = await verify(asymmetricToken, createLocalJWKSet(jwks))
      expect(result.error).toBeNull()
      expect(result.data!.userClaims!.id).toBe('user-own')
    })

    it('accepts a plain key function without the key set accessors', async () => {
      const localSet = createLocalJWKSet(jwks)
      const calls: string[] = []
      // A JWKS key set does not resolve symmetric keys, so a plain function
      // returns the shared secret itself.
      const resolver: SupabaseEnv['jwks'] = (header, input) => {
        calls.push(String(header.kid))
        return header.alg === 'HS256' ? secret : localSet(header, input)
      }

      for (const token of [asymmetricToken, symmetricToken]) {
        const result = await verify(token, resolver)
        expect(result.error).toBeNull()
      }
      expect(calls).toEqual(['own-key-1', 'own-key-2'])
    })

    it('reports an unknown kid as a token failure, not a server failure', async () => {
      const other = await generateKeyPair('ES256')
      const token = await new SignJWT({ sub: 'user-own' })
        .setProtectedHeader({ alg: 'ES256', kid: 'unknown-kid' })
        .setExpirationTime('1h')
        .sign(other.privateKey)

      const result = await verify(token, createLocalJWKSet(jwks))

      expect(result.error!.code).toBe(InvalidJwtError)
      expect(result.error!.status).toBe(401)
    })

    it('reports a resolver that throws as a JWKS failure', async () => {
      const result = await verify(asymmetricToken, () => {
        throw new Error('key store unavailable')
      })

      expect(result.error!.code).toBe(JwksFetchFailedError)
      expect(result.error!.status).toBe(500)
    })
  })

  describe('parseAuthMode edge cases', () => {
    it('treats trailing colon as bare mode (default key)', async () => {
      const creds: Credentials = {
        token: null,
        apikey: 'sb_publishable_xyz',
      }
      const result = await verifyCredentials(creds, {
        auth: 'publishable:' as 'publishable',
        env: makeEnv(),
      })
      expect(result.error).toBeNull()
      expect(result.data!.authMode).toBe('publishable')
    })

    it('treats multiple colons as part of key name', async () => {
      const env = makeEnv({
        publishableKeys: { 'key:extra': 'sb_publishable_colon' },
      })
      const creds: Credentials = {
        token: null,
        apikey: 'sb_publishable_colon',
      }
      const result = await verifyCredentials(creds, {
        auth: 'publishable:key:extra' as 'publishable',
        env,
      })
      expect(result.error).toBeNull()
      expect(result.data!.authMode).toBe('publishable')
    })

    it('fails wildcard with empty key object', async () => {
      const env = makeEnv({ publishableKeys: {} })
      const creds: Credentials = {
        token: null,
        apikey: 'sb_publishable_xyz',
      }
      const result = await verifyCredentials(creds, {
        auth: 'publishable:*' as 'publishable',
        env,
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(NoKeysConfiguredError)
    })
  })

  describe('array auth (first match wins)', () => {
    it('matches second mode when first fails and returns its keyName', async () => {
      const creds: Credentials = {
        token: null,
        apikey: 'sb_publishable_xyz',
      }
      const result = await verifyCredentials(creds, {
        auth: ['secret', 'publishable'],
        env: makeEnv(),
      })
      expect(result.error).toBeNull()
      expect(result.data!.authMode).toBe('publishable')
      expect(result.data!.keyName).toBe('default')
    })

    it('matches first mode when it succeeds', async () => {
      const creds: Credentials = { token: null, apikey: null }
      const result = await verifyCredentials(creds, {
        auth: ['none', 'publishable'],
        env: makeEnv(),
      })
      expect(result.error).toBeNull()
      expect(result.data!.authMode).toBe('none')
    })
  })

  describe('invalid credential rejection (no silent fallthrough)', () => {
    let jwks: JSONWebKeySet

    beforeAll(async () => {
      const { publicKey } = await generateKeyPair('RS256')
      const publicJwk = await exportJWK(publicKey)
      publicJwk.alg = 'RS256'
      publicJwk.use = 'sig'
      jwks = { keys: [publicJwk] }
    })

    it('rejects invalid JWT instead of falling through to none mode', async () => {
      const creds: Credentials = { token: 'garbage.jwt.token', apikey: null }
      const result = await verifyCredentials(creds, {
        auth: ['user', 'none'],
        env: makeEnv({ jwks }),
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(InvalidJwtError)
    })

    it('rejects expired JWT instead of falling through to none mode', async () => {
      const { privateKey, publicKey } = await generateKeyPair('RS256')
      const publicJwk = await exportJWK(publicKey)
      publicJwk.alg = 'RS256'
      publicJwk.use = 'sig'
      const expiredJwks = { keys: [publicJwk] }

      const expiredToken = await new SignJWT({ sub: 'user-123' })
        .setProtectedHeader({ alg: 'RS256' })
        .setIssuedAt(Math.floor(Date.now() / 1000) - 7200)
        .setExpirationTime(Math.floor(Date.now() / 1000) - 3600)
        .sign(privateKey)

      const creds: Credentials = { token: expiredToken, apikey: null }
      const result = await verifyCredentials(creds, {
        auth: ['user', 'none'],
        env: makeEnv({ jwks: expiredJwks }),
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(InvalidJwtError)
    })

    it('falls through to always when no token is present', async () => {
      const creds: Credentials = { token: null, apikey: null }
      const result = await verifyCredentials(creds, {
        auth: ['user', 'none'],
        env: makeEnv({ jwks }),
      })
      expect(result.error).toBeNull()
      expect(result.data!.authMode).toBe('none')
    })

    it('rejects invalid JWT even when publishable mode follows', async () => {
      const creds: Credentials = {
        token: 'garbage.jwt.token',
        apikey: 'sb_publishable_xyz',
      }
      const result = await verifyCredentials(creds, {
        auth: ['user', 'publishable'],
        env: makeEnv({ jwks }),
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(InvalidJwtError)
    })

    it('rejects invalid JWT instead of falling through to secret mode', async () => {
      const creds: Credentials = {
        token: 'garbage.jwt.token',
        apikey: 'sb_secret_xyz',
      }
      const result = await verifyCredentials(creds, {
        auth: ['user', 'secret'],
        env: makeEnv({ jwks }),
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(InvalidJwtError)
    })

    it('falls through to secret when Authorization carries an sb_ secret', async () => {
      // supabase-js forwards `sb_*` keys in BOTH headers; the JWT check must
      // skip rather than reject so the `secret` mode can match the apikey.
      const creds: Credentials = {
        token: 'sb_secret_xyz',
        apikey: 'sb_secret_xyz',
      }
      const result = await verifyCredentials(creds, {
        auth: ['user', 'secret'],
        env: makeEnv({ jwks }),
      })
      expect(result.error).toBeNull()
      expect(result.data!.authMode).toBe('secret')
      expect(result.data!.keyName).toBe('default')
    })

    it('falls through to publishable when Authorization carries an sb_ publishable key', async () => {
      const creds: Credentials = {
        token: 'sb_publishable_xyz',
        apikey: 'sb_publishable_xyz',
      }
      const result = await verifyCredentials(creds, {
        auth: ['user', 'publishable'],
        env: makeEnv({ jwks }),
      })
      expect(result.error).toBeNull()
      expect(result.data!.authMode).toBe('publishable')
      expect(result.data!.keyName).toBe('default')
    })

    it('rejects JWT with missing sub claim', async () => {
      const { privateKey, publicKey } = await generateKeyPair('RS256')
      const publicJwk = await exportJWK(publicKey)
      publicJwk.alg = 'RS256'
      publicJwk.use = 'sig'
      const noSubJwks = { keys: [publicJwk] }

      const noSubToken = await new SignJWT({ role: 'authenticated' })
        .setProtectedHeader({ alg: 'RS256' })
        .setIssuedAt()
        .setExpirationTime('1h')
        .sign(privateKey)

      const creds: Credentials = { token: noSubToken, apikey: null }
      const result = await verifyCredentials(creds, {
        auth: 'user',
        env: makeEnv({ jwks: noSubJwks }),
      })
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(InvalidJwtError)
    })
  })

  describe('allow → auth deprecation', () => {
    beforeEach(() => {
      _resetAllowDeprecationWarned()
    })

    it('still accepts the deprecated `allow` option', async () => {
      const creds: Credentials = { token: null, apikey: null }
      const result = await verifyCredentials(creds, {
        allow: 'none',
        env: makeEnv(),
      })
      expect(result.error).toBeNull()
      expect(result.data!.authMode).toBe('none')
    })

    it('emits a deprecation warning when `allow` is used', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const creds: Credentials = { token: null, apikey: null }
      await verifyCredentials(creds, {
        allow: 'none',
        env: makeEnv(),
      })
      expect(warn).toHaveBeenCalledTimes(1)
      const message = warn.mock.calls[0]![0] as string
      expect(message).toContain('@supabase/server')
      expect(message).toContain('`allow`')
      expect(message).toContain('`auth`')
      warn.mockRestore()
    })

    it('only warns once across multiple calls', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const creds: Credentials = { token: null, apikey: null }
      await verifyCredentials(creds, { allow: 'none', env: makeEnv() })
      await verifyCredentials(creds, { allow: 'none', env: makeEnv() })
      await verifyCredentials(creds, { allow: 'none', env: makeEnv() })
      expect(warn).toHaveBeenCalledTimes(1)
      warn.mockRestore()
    })

    it('does not warn when `auth` is used', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const creds: Credentials = { token: null, apikey: null }
      await verifyCredentials(creds, { auth: 'none', env: makeEnv() })
      expect(warn).not.toHaveBeenCalled()
      warn.mockRestore()
    })

    it('prefers `auth` over `allow` when both are provided', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const creds: Credentials = { token: null, apikey: 'sb_secret_xyz' }
      const result = await verifyCredentials(creds, {
        // `auth` should win and the secret key should match.
        auth: 'secret',
        // `allow` would have rejected the secret key (publishable mode).
        allow: 'publishable',
        env: makeEnv(),
      })
      expect(result.error).toBeNull()
      expect(result.data!.authMode).toBe('secret')
      // No warning since `auth` is the operative option.
      expect(warn).not.toHaveBeenCalled()
      warn.mockRestore()
    })

    it('defaults to `user` when neither `auth` nor `allow` is provided', async () => {
      const creds: Credentials = { token: null, apikey: null }
      const result = await verifyCredentials(creds, { env: makeEnv() })
      // No token, no apikey, default mode is `user` → nothing to verify.
      expect(result.error).not.toBeNull()
      expect(result.error!.code).toBe(MissingCredentialsError)
    })
  })

  describe('error diagnostics', () => {
    async function failWith(
      creds: Credentials,
      options: Parameters<typeof verifyCredentials>[1],
    ) {
      const result = await verifyCredentials(creds, options)
      expect(result.error).not.toBeNull()
      return result.error!
    }

    it('names the accepted auth modes and what the request carried', async () => {
      const error = await failWith(
        { token: null, apikey: null },
        { auth: ['user', 'publishable'], env: makeEnv() },
      )
      expect(error.code).toBe(MissingCredentialsError)
      expect(error.status).toBe(401)
      expect(error.message).toContain('"user", "publishable"')
      expect(error.hint).toContain('Authorization: Bearer <jwt>')
      expect(error.hint).toContain('apikey: <publishable key>')
      expect(error.details).toMatchObject({
        acceptedAuthModes: ['user', 'publishable'],
        received: { authorization: 'absent', apikey: 'absent' },
      })
    })

    it('calls out a secret key sent to a publishable-only endpoint', async () => {
      const error = await failWith(
        { token: null, apikey: 'sb_secret_xyz' },
        { auth: 'publishable', env: makeEnv() },
      )
      expect(error.code).toBe(InvalidApiKeyError)
      expect(error.status).toBe(401)
      expect(error.hint).toContain('only accepts publishable keys')
      expect(error.details).toMatchObject({
        received: { apikey: 'secret' },
      })
    })

    it('calls out a publishable key sent to a secret-only endpoint', async () => {
      const error = await failWith(
        { token: null, apikey: 'sb_publishable_xyz' },
        { auth: 'secret', env: makeEnv() },
      )
      expect(error.code).toBe(InvalidApiKeyError)
      expect(error.hint).toContain('only accepts secret keys')
    })

    it('calls out a legacy JWT-style anon/service_role key', async () => {
      const error = await failWith(
        { token: null, apikey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.legacy' },
        { auth: 'publishable', env: makeEnv() },
      )
      expect(error.code).toBe(InvalidApiKeyError)
      expect(error.hint).toContain('legacy JWT-based key')
      expect(error.details).toMatchObject({
        received: { apikey: 'legacy-jwt' },
      })
    })

    it('lists configured key names, never key values', async () => {
      const error = await failWith(
        { token: null, apikey: 'sb_publishable_nope' },
        {
          auth: 'publishable:*',
          env: makeEnv({
            publishableKeys: {
              web: 'sb_publishable_web',
              mobile: 'sb_publishable_mobile',
            },
          }),
        },
      )
      expect(error.details).toMatchObject({
        configuredKeyNames: { publishable: ['web', 'mobile'] },
      })
      const serialized = JSON.stringify(error.toJSON())
      expect(serialized).toContain('web')
      expect(serialized).not.toContain('sb_publishable_web')
      expect(serialized).not.toContain('sb_publishable_nope')
    })

    it('reports a missing JWKS as a 500, not a 401', async () => {
      // A Docker-internal project URL cannot derive a JWKS endpoint.
      const error = await failWith(
        { token: 'header.payload.signature', apikey: null },
        { auth: 'user', env: makeEnv({ url: 'http://kong:8000', jwks: null }) },
      )
      expect(error.code).toBe(JwksNotConfiguredError)
      expect(error.status).toBe(500)
      expect(error.hint).toContain('SUPABASE_JWKS_URL')
    })

    it('reports an unmatched named key as a 500 misconfiguration', async () => {
      const error = await failWith(
        { token: null, apikey: 'sb_publishable_xyz' },
        {
          auth: 'publishable:mobile',
          env: makeEnv({ publishableKeys: { default: 'sb_publishable_xyz' } }),
        },
      )
      expect(error.code).toBe(NoKeysConfiguredError)
      expect(error.status).toBe(500)
      expect(error.message).toContain('"publishable:mobile"')
      expect(error.hint).toContain('"default"')
      expect(error.details).toMatchObject({
        mode: 'publishable:mobile',
        keyKind: 'publishable',
      })
    })

    it('still lets a later mode match when an earlier one is unreachable', async () => {
      // `publishable:mobile` can never match, but `secret` can — the
      // misconfiguration must not short-circuit the chain.
      const result = await verifyCredentials(
        { token: null, apikey: 'sb_secret_xyz' },
        {
          auth: ['publishable:mobile', 'secret'],
          env: makeEnv(),
        },
      )
      expect(result.error).toBeNull()
      expect(result.data!.authMode).toBe('secret')
    })

    describe('key matched under another name', () => {
      it('names the key bare secret rejected and the modes that would accept it', async () => {
        const error = await failWith(
          { token: null, apikey: 'sb_secret_vercel' },
          {
            auth: 'secret',
            env: makeEnv({
              secretKeys: {
                default: 'sb_secret_default',
                vercel: 'sb_secret_vercel',
              },
            }),
          },
        )
        expect(error.code).toBe(InvalidApiKeyError)
        expect(error.status).toBe(401)
        expect(error.hint).toContain('secret key named "vercel"')
        expect(error.hint).toContain('accepts only the key named "default"')
        expect(error.hint).toContain("'secret:vercel'")
        expect(error.hint).toContain("'secret:*'")
        expect(error.details).toMatchObject({ matchedKeyName: 'vercel' })
      })

      it('names the key a named secret mode rejected', async () => {
        const error = await failWith(
          { token: null, apikey: 'sb_secret_mobile' },
          {
            auth: 'secret:web',
            env: makeEnv({
              secretKeys: { web: 'sb_secret_web', mobile: 'sb_secret_mobile' },
            }),
          },
        )
        expect(error.code).toBe(InvalidApiKeyError)
        expect(error.hint).toContain('secret key named "mobile"')
        expect(error.hint).toContain('accepts only the key named "web"')
        expect(error.hint).toContain("'secret:mobile'")
        expect(error.details).toMatchObject({ matchedKeyName: 'mobile' })
      })

      it('names the key bare publishable rejected', async () => {
        const error = await failWith(
          { token: null, apikey: 'sb_publishable_web' },
          {
            auth: 'publishable',
            env: makeEnv({
              publishableKeys: {
                default: 'sb_publishable_default',
                web: 'sb_publishable_web',
              },
            }),
          },
        )
        expect(error.code).toBe(InvalidApiKeyError)
        expect(error.hint).toContain('publishable key named "web"')
        expect(error.hint).toContain("'publishable:web'")
        expect(error.hint).toContain("'publishable:*'")
        expect(error.details).toMatchObject({ matchedKeyName: 'web' })
      })

      it('still names the key when the key mode sits inside a chain', async () => {
        const error = await failWith(
          { token: null, apikey: 'sb_secret_vercel' },
          {
            auth: ['user', 'secret'],
            env: makeEnv({
              secretKeys: {
                default: 'sb_secret_default',
                vercel: 'sb_secret_vercel',
              },
            }),
          },
        )
        expect(error.code).toBe(InvalidApiKeyError)
        expect(error.hint).toContain('secret key named "vercel"')
        expect(error.details).toMatchObject({ matchedKeyName: 'vercel' })
      })

      it('never puts key values in the hint or details', async () => {
        const error = await failWith(
          { token: null, apikey: 'sb_secret_vercel' },
          {
            auth: 'secret',
            env: makeEnv({
              secretKeys: {
                default: 'sb_secret_default',
                vercel: 'sb_secret_vercel',
              },
            }),
          },
        )
        const serialized = JSON.stringify(error.toJSON())
        expect(serialized).toContain('vercel')
        expect(serialized).not.toContain('sb_secret_vercel')
        expect(serialized).not.toContain('sb_secret_default')
      })

      it('keeps the generic hint when the key matches nothing', async () => {
        const error = await failWith(
          { token: null, apikey: 'sb_secret_nope' },
          {
            auth: 'secret',
            env: makeEnv({
              secretKeys: {
                default: 'sb_secret_default',
                vercel: 'sb_secret_vercel',
              },
            }),
          },
        )
        expect(error.code).toBe(InvalidApiKeyError)
        expect(error.hint).toContain('matched no configured key')
        expect(error.details).not.toHaveProperty('matchedKeyName')
      })
    })

    it('stamps provenance on every error', async () => {
      const error = await failWith(
        { token: null, apikey: null },
        { auth: 'user', env: makeEnv() },
      )
      expect(error.source).toBe('@supabase/server')
      expect(error.message.startsWith('[@supabase/server] ')).toBe(true)
      expect(error.docs).toContain('error-handling.md#missing_credentials')
    })
  })
})
