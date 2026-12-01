import {
  ErrorCodeHeader,
  type ErrorPayload,
  type MinimalErrorPayload,
  type ProblemDetailsPayload,
  type SupabaseServerError,
} from './errors.js'
import type { ErrorResponseConfig } from './types.js'

/**
 * Renders a {@link SupabaseServerError} as the JSON error response every layer
 * of the library returns.
 *
 * One place so `withSupabase` and the middleware that answer directly
 * (`withClaims`, `withRequiredClaims`, `withPostgresClient`,
 * `withPostgresAdminClient`, `withOAuthProtectedResource`) stay consistent:
 * same body, same `x-supabase-server-error` header, same status.
 * `errors.format: 'problem'` renders an RFC 9457 Problem Details document as
 * `application/problem+json` instead.
 *
 * @param error - The error to render.
 * @param options - Body verbosity and format.
 *
 * @internal
 */
export function errorResponse(
  error: SupabaseServerError,
  options?: {
    /** Body verbosity and format. @see {@link ErrorResponseConfig} */
    errors?: ErrorResponseConfig
  },
): Response {
  if (options?.errors?.format === 'problem') {
    return new Response(
      JSON.stringify(buildProblemDetails(error, options.errors)),
      {
        status: error.status,
        headers: {
          'Content-Type': 'application/problem+json',
          [ErrorCodeHeader]: error.code,
        },
      },
    )
  }
  return Response.json(buildErrorBody(error, options?.errors), {
    status: error.status,
    headers: { [ErrorCodeHeader]: error.code },
  })
}

/** Words in error codes that keep their capitals in a problem `title`. */
const TitleAcronyms = new Set(['API', 'JWKS', 'JWT', 'URL'])

/**
 * A short title from an error code: `INVALID_JWT` becomes `Invalid JWT`. A
 * code always describes the same problem type, so its title is stable, as
 * RFC 9457 §3.1.3 asks.
 *
 * @internal
 */
export function problemTitle(code: string): string {
  return code
    .split('_')
    .filter(Boolean)
    .map((word, index) => {
      if (TitleAcronyms.has(word)) return word
      const lower = word.toLowerCase()
      if (lower === 'supabase') return 'Supabase'
      return index === 0 ? lower[0]!.toUpperCase() + lower.slice(1) : lower
    })
    .join(' ')
}

/**
 * Builds an RFC 9457 Problem Details body. `type` is the code's documentation
 * URL, which identifies the problem type, so it stays when `detailed` is
 * `false`; `hint` and `details` come off as they do in the default body.
 *
 * @internal
 */
export function buildProblemDetails(
  error: SupabaseServerError,
  errors?: ErrorResponseConfig,
): ProblemDetailsPayload {
  const payload = error.toJSON()
  const problem: ProblemDetailsPayload = {
    type: payload.docs,
    title: problemTitle(payload.code),
    status: error.status,
    detail: payload.message,
    code: payload.code,
  }
  if (errors?.detailed === false) return problem
  if (payload.hint !== undefined) problem.hint = payload.hint
  if (payload.details !== undefined) problem.details = payload.details
  return problem
}

/**
 * Builds the response body, honouring {@link ErrorResponseConfig}.
 *
 * `detailed: false` reduces the body to `code` and `message` — everything
 * aimed at whoever is building against the endpoint (`hint`, `docs`,
 * `details`) comes off the wire. Provenance survives regardless: `message`
 * keeps its `[@supabase/server]` prefix, and the code is still sent as the
 * `x-supabase-server-error` header.
 *
 * The error object itself is untouched, so callers reading it directly still
 * get everything.
 *
 * @internal
 */
export function buildErrorBody(
  error: SupabaseServerError,
  errors?: ErrorResponseConfig,
): ErrorPayload | MinimalErrorPayload {
  const payload = error.toJSON()
  if (errors?.detailed !== false) return payload

  const { code, message } = payload
  return { code, message }
}
