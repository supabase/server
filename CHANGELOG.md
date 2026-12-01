# Changelog

## [1.10.0](https://github.com/supabase/server/compare/server-v1.9.2...server-v1.10.0) (2026-12-01)


### Features

* add via and middleware to X-Client-Info on clients ([#197](https://github.com/supabase/server/issues/197)) ([6271e9b](https://github.com/supabase/server/commit/6271e9b0ff70c7ac643d7279148a3eb4530eb16a))

## [1.9.2](https://github.com/supabase/server/compare/server-v1.9.1...server-v1.9.2) (2026-10-12)


### Bug Fixes

* remove public beta and alpha designations ([#192](https://github.com/supabase/server/issues/192)) ([b5797a1](https://github.com/supabase/server/commit/b5797a182c521ebd71ceb89c5b58a5b5fcb83195))

## [1.9.1](https://github.com/supabase/server/compare/server-v1.9.0...server-v1.9.1) (2026-10-05)


### Bug Fixes

* align skill with adapter deprecation and drop unshipped doc link ([#189](https://github.com/supabase/server/issues/189)) ([e632e4f](https://github.com/supabase/server/commit/e632e4f85d794b355e6d19d1ffceb00caf08110a))

## [1.9.0](https://github.com/supabase/server/compare/server-v1.8.1...server-v1.9.0) (2026-09-30)


### Features

* drop alpha labels, deprecate adapters, pin doc imports to [@1](https://github.com/1) ([#185](https://github.com/supabase/server/issues/185)) ([da3a60a](https://github.com/supabase/server/commit/da3a60a1871fe1a8d829779829e92e68dce35399))

## [1.8.1](https://github.com/supabase/server/compare/server-v1.8.0...server-v1.8.1) (2026-09-25)


### Bug Fixes

* treat an empty-string OAuth URL option as unset ([#182](https://github.com/supabase/server/issues/182)) ([52ff583](https://github.com/supabase/server/commit/52ff58359f7222beb6763361a054189851af3fa2))

## [1.8.0](https://github.com/supabase/server/compare/server-v1.7.2...server-v1.8.0) (2026-09-22)


### Features

* add PostgresPoolError codes for pool busy and connect paused ([#177](https://github.com/supabase/server/issues/177)) ([f7aeabd](https://github.com/supabase/server/commit/f7aeabd524f902931e5eb9d1ec30dc8a31099235))
* pool size and checkout timeout options, default application_name ([#180](https://github.com/supabase/server/issues/180)) ([cf31fc9](https://github.com/supabase/server/commit/cf31fc943e167792cb3c9d4538a3363a4bab4664))

## [1.7.2](https://github.com/supabase/server/compare/server-v1.7.1...server-v1.7.2) (2026-09-22)


### Bug Fixes

* back off after failed postgres connects and cap checkout waits ([#176](https://github.com/supabase/server/issues/176)) ([2dfa399](https://github.com/supabase/server/commit/2dfa399a912f6f20c338c36cde2bf957e0058868))

## [1.7.1](https://github.com/supabase/server/compare/server-v1.7.0...server-v1.7.1) (2026-09-21)


### Bug Fixes

* name the claim when JWT aud, iss, or nbf validation fails ([#171](https://github.com/supabase/server/issues/171)) ([a94e5e2](https://github.com/supabase/server/commit/a94e5e2ff74602ca8b1bf8d7bb19b450b690ebee))

## [1.7.0](https://github.com/supabase/server/compare/server-v1.6.1...server-v1.7.0) (2026-09-17)


### Features

* accept errors.detailed on every direct-answering middleware ([#158](https://github.com/supabase/server/issues/158)) ([c8c8198](https://github.com/supabase/server/commit/c8c819820a947b8307831d3a4ac34ded0e971d93))
* derive the `JWKS URL` from `SUPABASE_URL` ([#167](https://github.com/supabase/server/issues/167)) ([08b9518](https://github.com/supabase/server/commit/08b95180158666b64b463ea14c4c9f2c0fe4f1c6))
* validate jwt audience and issuer ([#160](https://github.com/supabase/server/issues/160)) ([1c65709](https://github.com/supabase/server/commit/1c65709f3b52f67281b29f45229ae9290879cfbd))


### Bug Fixes

* fetch the remote JWKS before rejecting an HS256 token ([#163](https://github.com/supabase/server/issues/163)) ([d298878](https://github.com/supabase/server/commit/d298878e8df89bc231df3154b9aafac03ffc0730))
* refresh a remote JWKS for HS256 tokens after key rotation ([#165](https://github.com/supabase/server/issues/165)) ([85caf73](https://github.com/supabase/server/commit/85caf732b554a303e79bbe4f9f3b3d72e5fcc2c8))

## [1.6.1](https://github.com/supabase/server/compare/server-v1.6.0...server-v1.6.1) (2026-09-15)


### Bug Fixes

* **cors:** preserve network error responses ([#162](https://github.com/supabase/server/issues/162)) ([a0ad38e](https://github.com/supabase/server/commit/a0ad38e8c3993765d889ce34f46effaa8a65c6cc))
* default Database generic to any, matching createClient() ([#156](https://github.com/supabase/server/issues/156)) ([0c229c2](https://github.com/supabase/server/commit/0c229c2d0c30a11f495731c989c6b3a7e686fd2d))
* name the key a bare secret/publishable mode rejected ([#155](https://github.com/supabase/server/issues/155)) ([bf1ca09](https://github.com/supabase/server/commit/bf1ca09b59cc36921f8207c6b6eb7deee9b56938))

## [1.6.0](https://github.com/supabase/server/compare/server-v1.5.3...server-v1.6.0) (2026-09-09)


### Features

* compose withSupabase as a pipeline entry ([#145](https://github.com/supabase/server/issues/145)) ([65f8705](https://github.com/supabase/server/commit/65f870565a8270cc610cb7f62758bd026e54f8c7))


### Bug Fixes

* recognize Supabase edge runtime via SB_EXECUTION_ID ([#153](https://github.com/supabase/server/issues/153)) ([11b02f3](https://github.com/supabase/server/commit/11b02f37ab691f74d964af89345048bd578879ec))
* **types:** only accept 'none' as the last entry of AuthConfig ([#148](https://github.com/supabase/server/issues/148)) ([edfb411](https://github.com/supabase/server/commit/edfb411dd732ead3dfd99247e79cc620f3608edf))

## [1.5.3](https://github.com/supabase/server/compare/server-v1.5.2...server-v1.5.3) (2026-09-03)


### Miscellaneous Chores

* release 1.5.3 ([#142](https://github.com/supabase/server/issues/142)) ([96243af](https://github.com/supabase/server/commit/96243afa5cd725dfa6e891c37e39ed505312c7ee))

## [1.5.2](https://github.com/supabase/server/compare/server-v1.5.1...server-v1.5.2) (2026-09-01)


### Bug Fixes

* attach error listeners to pooled pg connections ([#136](https://github.com/supabase/server/issues/136)) ([c231b95](https://github.com/supabase/server/commit/c231b95e940d922af3986a81576fe55640f527d3))

## [1.5.1](https://github.com/supabase/server/compare/server-v1.4.1...server-v1.5.1) (2026-08-31)


### Features

* `withOAuthProtectedResource` url config ([#117](https://github.com/supabase/server/issues/117)) ([11cce29](https://github.com/supabase/server/commit/11cce29d1a1dda312a72a17f496e369ebdb56b49))
* add `withOAuthProtectedResource` ([#113](https://github.com/supabase/server/issues/113)) ([3908590](https://github.com/supabase/server/commit/39085907d163a434f18132639f92ab4b5082b5ab))
* add withRequiredClaims user-mode auth gate ([#127](https://github.com/supabase/server/issues/127)) ([05a95b6](https://github.com/supabase/server/commit/05a95b6dcb69d74e9fddf5d57b8d8e04e72e6696))
* **errors:** add self-identifying errors with hints and diagnostics ([#130](https://github.com/supabase/server/issues/130)) ([b8b086c](https://github.com/supabase/server/commit/b8b086c021b356d414c4e85ee8980594c4dc539e))
* flow upstream ctx types through withSupabase nesting ([#119](https://github.com/supabase/server/issues/119)) ([f393c6e](https://github.com/supabase/server/commit/f393c6e7257fb103017d70a56e0437fcc7a9f060))
* **middleware:** ship withPostgresClient and withPostgresAdminClient ([#115](https://github.com/supabase/server/issues/115)) ([77656ba](https://github.com/supabase/server/commit/77656bae3b76d37cebcf53a089230fe59c94161b))
* validate middleware prereqs against Supabase context ([#126](https://github.com/supabase/server/issues/126)) ([1576369](https://github.com/supabase/server/commit/15763696d4600508e00402e08af80853bae14b42))
* withSupabase on the @supabase/middleware engine ([#88](https://github.com/supabase/server/issues/88)) ([2b5d4fd](https://github.com/supabase/server/commit/2b5d4fd82e2b38e5de3b19c840b3ca1a9813d893))


### Bug Fixes

* construct supabaseAdmin lazily on first access ([#124](https://github.com/supabase/server/issues/124)) ([fbb652f](https://github.com/supabase/server/commit/fbb652f55e28669cc57f4319126b4734c9a40e6f))
* declare pg and keep it out of the root CJS bundle ([#122](https://github.com/supabase/server/issues/122)) ([f05307f](https://github.com/supabase/server/commit/f05307ff4a6128940deb3151ef13b27bcf5c4116))
* harden oauth-protected-resource header and URL edge cases ([#131](https://github.com/supabase/server/issues/131)) ([0c1a2b6](https://github.com/supabase/server/commit/0c1a2b67e4af10464104f963437b9061a4064684))
* migrate `withOAuthProtectedResource` to `defineMiddleware` ([#116](https://github.com/supabase/server/issues/116)) ([04831ce](https://github.com/supabase/server/commit/04831cedcccedfdbdce99fbbaf6ee80fc8fc49b3))
* report missing JWKS as ENV_ERROR in user-mode verification ([#128](https://github.com/supabase/server/issues/128)) ([9c064c5](https://github.com/supabase/server/commit/9c064c58df01f741b0941641245e81be3d15e350))
* require node &gt;=22 to match @supabase/middleware ([#132](https://github.com/supabase/server/issues/132)) ([d60afcf](https://github.com/supabase/server/commit/d60afcfa113377d1f62d42d42c1eb0f6459d140d))


### Miscellaneous Chores

* force release 1.5.1 ([#133](https://github.com/supabase/server/issues/133)) ([0eed2d8](https://github.com/supabase/server/commit/0eed2d8a282d4acfb3d55a8546826a34551d11ee))
* rewind phantom 1.5.0 version files ([#135](https://github.com/supabase/server/issues/135)) ([b9e3874](https://github.com/supabase/server/commit/b9e38740e465a6844cc383b974e01a11344703c7))

## [1.4.1](https://github.com/supabase/server/compare/server-v1.4.0...server-v1.4.1) (2026-07-22)


### Bug Fixes

* add Database type override to elysia adapter ([#106](https://github.com/supabase/server/issues/106)) ([8d5c781](https://github.com/supabase/server/commit/8d5c781b3bf279f4c19b8414b975f5cddb49f970))
* add hono adapter Database type override ([#100](https://github.com/supabase/server/issues/100)) ([ca53801](https://github.com/supabase/server/commit/ca53801cb56d8224ef81aa98c4d15a7e49941a0a))
* apply Injectable programmatically so NestJS adapter loads in raw Node ([#107](https://github.com/supabase/server/issues/107)) ([9e45b42](https://github.com/supabase/server/commit/9e45b42a49e42c2cf0cc2c49f0aec11ae5a2ae31))

## [1.4.0](https://github.com/supabase/server/compare/server-v1.3.1...server-v1.4.0) (2026-07-13)

### Features

- explicit cors config shape ('default' | 'disabled' | { headers }) ([#102](https://github.com/supabase/server/issues/102)) ([297925f](https://github.com/supabase/server/commit/297925fa1149a61d148306fdb6ba28e66bc0a737))

## [1.3.1](https://github.com/supabase/server/compare/server-v1.3.0...server-v1.3.1) (2026-07-03)

### Bug Fixes

- expand [@module](https://github.com/module) comment to restore rich JSR overview ([#96](https://github.com/supabase/server/issues/96)) ([a41aeeb](https://github.com/supabase/server/commit/a41aeebd59ef99ca04bd8bbed859ab046b5de61d))

## [1.3.0](https://github.com/supabase/server/compare/server-v1.2.0...server-v1.3.0) (2026-07-03)

### Features

- add attw type export checking to CI ([#93](https://github.com/supabase/server/issues/93)) ([e1e2b72](https://github.com/supabase/server/commit/e1e2b72e81660c787b0445dbdf69946b95324abd))

### Bug Fixes

- add ./peer/supabase-js to jsr.json exports ([#94](https://github.com/supabase/server/issues/94)) ([04276d0](https://github.com/supabase/server/commit/04276d015c8b65f50c1944a9e8407fe01f444703))
- **test:** correct sub claim in remote JWKS token fixture and wire tests into CI ([#89](https://github.com/supabase/server/issues/89)) ([744105b](https://github.com/supabase/server/commit/744105b458e637b5211021d3e6b9de2d91da6b72))

## [1.2.0](https://github.com/supabase/server/compare/server-v1.1.0...server-v1.2.0) (2026-06-17)

### Features

- add NestJS adapter ([#55](https://github.com/supabase/server/issues/55)) ([3052a6b](https://github.com/supabase/server/commit/3052a6b30931f0478bfc4f9dcd25505292b585a9))
- add support for `HS256` JWKs ([#83](https://github.com/supabase/server/issues/83)) ([67c840d](https://github.com/supabase/server/commit/67c840dc5e8df9374877ca94dc6b6e278e4b13f9))

### Bug Fixes

- **docs:** Replace manual context casting with Hono Env type ([#77](https://github.com/supabase/server/issues/77)) ([5ac7ccf](https://github.com/supabase/server/commit/5ac7ccf629c246164659b8c1dc329c3e3066ff14))
- **test:** lint regression in hono tests ([#79](https://github.com/supabase/server/issues/79)) ([182412b](https://github.com/supabase/server/commit/182412b2f0586fa942a6b6d2662fddf0776da9cf))

## [1.1.0](https://github.com/supabase/server/compare/server-v1.0.0...server-v1.1.0) (2026-05-19)

### Features

- add Elysia adapter ([#46](https://github.com/supabase/server/issues/46)) ([148169e](https://github.com/supabase/server/commit/148169e5f7737ea50049f3649056f5a44a266a1f))
- **env:** add support for JWKS discovery endpoints ([#53](https://github.com/supabase/server/issues/53)) ([45d677a](https://github.com/supabase/server/commit/45d677ae6539cfa58e0c339960f53e9a7ca90e7d))

### Bug Fixes

- **auth:** skip user mode when token has sb\_ prefix ([#67](https://github.com/supabase/server/issues/67)) ([b193216](https://github.com/supabase/server/commit/b1932169e28163040b9b22db73b0f84739d9bb8b))
- **ci:** update node packages ([#57](https://github.com/supabase/server/issues/57)) ([f275907](https://github.com/supabase/server/commit/f2759071fd84932e15ebd48f21c04ab311bd5237))
- **jsr:** resolve slow-type errors in elysia and h3 adapters ([#69](https://github.com/supabase/server/issues/69)) ([7c56b13](https://github.com/supabase/server/commit/7c56b132985bd04673108dab7251b1939326d18e))

## [1.0.0](https://github.com/supabase/server/compare/server-v0.2.0...server-v1.0.0) (2026-05-06)

### Miscellaneous Chores

- release 1.0.0 ([#50](https://github.com/supabase/server/issues/50)) ([67de77f](https://github.com/supabase/server/commit/67de77f00b7ebbf4e1de973489703959c7e3a838))

## [0.2.0](https://github.com/supabase/server/compare/server-v0.1.4...server-v0.2.0) (2026-04-24)

### ⚠ BREAKING CHANGES

- when multiple auth modes are allowed, a present-but-invalid JWT is now rejected with InvalidCredentialsError instead of falling through to the next mode. Clients that previously relied on silent fallthrough (e.g., stale token + valid apikey) must now either omit the Authorization header or refresh the token.

### Features

- add H3 adapter ([#36](https://github.com/supabase/server/issues/36)) ([4310142](https://github.com/supabase/server/commit/43101427e64c01b986376ca5d94c5e008d0adcdf))

### Bug Fixes

- reject invalid JWTs immediately instead of falling through to next auth mode ([#35](https://github.com/supabase/server/issues/35)) ([0251690](https://github.com/supabase/server/commit/0251690a7f57eb3e2d72074348d8a96f5fb55231))

## [0.1.4](https://github.com/supabase/server/compare/server-v0.1.3...server-v0.1.4) (2026-04-01)

### Features

- add `supabaseOptions` and refactor client creation to options objects ([#19](https://github.com/supabase/server/issues/19)) ([5a10099](https://github.com/supabase/server/commit/5a100995a1b6254f92768c82c74b1c754c29b3b2))
- exposing `keyName` to `SupabaseContext` ([#22](https://github.com/supabase/server/issues/22)) ([7f1b1a7](https://github.com/supabase/server/commit/7f1b1a75cc98d08a63275131481e5df825c10afb))
- implement server-side DX primitives, wrappers, and adapters ([#6](https://github.com/supabase/server/issues/6)) ([d206e5c](https://github.com/supabase/server/commit/d206e5cdb102bf96e0c501b72e7f161cbf9fba0c))
- passing down Database generic type to `createClient` ([#16](https://github.com/supabase/server/issues/16)) ([4053f6d](https://github.com/supabase/server/commit/4053f6d8db89201a239190a025b08cf19083acb4))
- set initial release version ([8352bda](https://github.com/supabase/server/commit/8352bda35c5967a6692f0a21744d30793e10709a))
- standardize error response ([#18](https://github.com/supabase/server/issues/18)) ([a7ddb74](https://github.com/supabase/server/commit/a7ddb74bfbbe4565d461be7df7f01e64854f6c06))

### Bug Fixes

- key name resolution for client creation ([#9](https://github.com/supabase/server/issues/9)) ([e17bd4e](https://github.com/supabase/server/commit/e17bd4ecb1c46d0dc1468f363c884090d78ae86a))
- move SKILL.md into skills/ subdirectory to align with agentskills spec ([#24](https://github.com/supabase/server/issues/24)) ([10c8780](https://github.com/supabase/server/commit/10c8780cc21de3bb860d2ec8bf5589f69d4ea447))
- release action ([#29](https://github.com/supabase/server/issues/29)) ([91580d1](https://github.com/supabase/server/commit/91580d11fd1217a22da1150757114ee980d6157b))
- remove provenance until repo is public ([2ebbc71](https://github.com/supabase/server/commit/2ebbc71e214c4bbae62c6af203a039801b5e3d4d))
- removing `core` lib exports from root index ([#17](https://github.com/supabase/server/issues/17)) ([5e53e3c](https://github.com/supabase/server/commit/5e53e3c14fcc7c198f1c0bbec9089b4aedd91473))
- support bare array format for SUPABASE_JWKS ([#8](https://github.com/supabase/server/issues/8)) ([6bd2e4d](https://github.com/supabase/server/commit/6bd2e4dfc1b60ce4cc8a1b59435b87797e1cb017))

## [0.1.3](https://github.com/supabase/server/compare/server-v0.1.2...server-v0.1.3) (2026-04-01)

### Bug Fixes

- move SKILL.md into skills/ subdirectory to align with agentskills spec ([#24](https://github.com/supabase/server/issues/24)) ([10c8780](https://github.com/supabase/server/commit/10c8780cc21de3bb860d2ec8bf5589f69d4ea447))

## [0.1.2](https://github.com/supabase/server/compare/server-v0.1.1...server-v0.1.2) (2026-04-01)

### Features

- exposing `keyName` to `SupabaseContext` ([#22](https://github.com/supabase/server/issues/22)) ([7f1b1a7](https://github.com/supabase/server/commit/7f1b1a75cc98d08a63275131481e5df825c10afb))

## [0.1.1](https://github.com/supabase/server/compare/server-v0.1.0...server-v0.1.1) (2026-03-26)

### Features

- add `supabaseOptions` and refactor client creation to options objects ([#19](https://github.com/supabase/server/issues/19)) ([5a10099](https://github.com/supabase/server/commit/5a100995a1b6254f92768c82c74b1c754c29b3b2))
- implement server-side DX primitives, wrappers, and adapters ([#6](https://github.com/supabase/server/issues/6)) ([d206e5c](https://github.com/supabase/server/commit/d206e5cdb102bf96e0c501b72e7f161cbf9fba0c))
- passing down Database generic type to `createClient` ([#16](https://github.com/supabase/server/issues/16)) ([4053f6d](https://github.com/supabase/server/commit/4053f6d8db89201a239190a025b08cf19083acb4))
- set initial release version ([8352bda](https://github.com/supabase/server/commit/8352bda35c5967a6692f0a21744d30793e10709a))
- standardize error response ([#18](https://github.com/supabase/server/issues/18)) ([a7ddb74](https://github.com/supabase/server/commit/a7ddb74bfbbe4565d461be7df7f01e64854f6c06))

### Bug Fixes

- key name resolution for client creation ([#9](https://github.com/supabase/server/issues/9)) ([e17bd4e](https://github.com/supabase/server/commit/e17bd4ecb1c46d0dc1468f363c884090d78ae86a))
- remove provenance until repo is public ([2ebbc71](https://github.com/supabase/server/commit/2ebbc71e214c4bbae62c6af203a039801b5e3d4d))
- removing `core` lib exports from root index ([#17](https://github.com/supabase/server/issues/17)) ([5e53e3c](https://github.com/supabase/server/commit/5e53e3c14fcc7c198f1c0bbec9089b4aedd91473))
- support bare array format for SUPABASE_JWKS ([#8](https://github.com/supabase/server/issues/8)) ([6bd2e4d](https://github.com/supabase/server/commit/6bd2e4dfc1b60ce4cc8a1b59435b87797e1cb017))

## 0.1.0 (2026-03-24)

### Features

- implement server-side DX primitives, wrappers, and adapters
- support bare array format for SUPABASE_JWKS
