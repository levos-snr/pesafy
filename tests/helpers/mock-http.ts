/**
 * Test utilities for mocking `src/utils/http` → `httpRequest`.
 *
 * Two layers
 * ──────────
 * 1. MODULE SETUP  — `mockHttpModule()` / `mockHttpFrom()`
 *    Call these at the TOP of your test file so vitest's hoisting works.
 *    ⚠️  vi.mock() must appear at module top-level (not inside describe/it).
 *    These helpers are kept for backward compatibility; prefer a top-level
 *    `vi.mock(…)` call in new test files (see examples below).
 *
 * 2. RESPONSE MANAGEMENT — `mockHttpOnce()` / `mockHttpError()` / `getHttpMock()`
 *    Call inside beforeEach / it blocks to control what each request returns.
 *
 * Typical new-test pattern
 * ────────────────────────
 *   vi.mock('../../utils/http/index.ts')               // hoisted by vitest
 *
 *   import { mockHttpOnce, mockHttpError, getHttpMock } from 'tests/helpers/mock-http.ts'
 *   import { TOKEN_RESPONSE, STK_PUSH_SUCCESS } from 'tests/helpers/daraja-fixtures.ts'
 *
 *   it('sends stk push', async () => {
 *     mockHttpOnce(TOKEN_RESPONSE)        // /oauth call
 *     mockHttpOnce(STK_PUSH_SUCCESS)      // /stkpush call
 *     await mpesa.stkPush({ … })
 *     expect(getHttpMock()).toHaveBeenCalledTimes(2)
 *   })
 */

import { vi } from 'vitest'
import * as httpModule from '../../src/utils/http/index.ts'
import type { HttpResponse, HttpRequestOptions } from '../../src/utils/http/index.ts'

export type { HttpResponse, HttpRequestOptions }
export { vi }

// ── Module setup (backward-compatible) ───────────────────────────────────────

/**
 * Standard vi.mock factory for `src/utils/http` — use at top of test files
 * that import modules two levels deep from `src/` (e.g. `src/mpesa/*.ts`).
 *
 * ⚠️  Must be called at module scope, not inside describe/it, for hoisting
 *     to take effect. Prefer an explicit top-level `vi.mock(…)` in new files.
 */
export function mockHttpModule() {
  vi.mock('../../src/utils/http', () => ({
    httpRequest: vi.fn(),
    withDarajaHttp: <T>(opts: T) => opts,
  }))
}

/**
 * Register the http mock with a depth-adjusted path for files under `src/`.
 * `relativeToSrc` is the slash-separated path of the *test file* relative to
 * `src/` — e.g. `'mpesa/stk-push'` for `src/mpesa/stk-push/stk-push.test.ts`.
 *
 * ⚠️  Same hoisting caveat as `mockHttpModule()`.
 */
export function mockHttpFrom(relativeToSrc: string) {
  const depth = relativeToSrc.split('/').filter(Boolean).length
  const prefix = '../'.repeat(depth + 1)
  vi.mock(`${prefix}utils/http`, () => ({
    httpRequest: vi.fn(),
    withDarajaHttp: <T>(opts: T) => opts,
  }))
}

// ── Response factory ──────────────────────────────────────────────────────────

/**
 * Build a synthetic `HttpResponse<T>` with no fetch involved.
 *
 * @param data    Parsed JSON body.
 * @param status  HTTP status code (default 200).
 * @param headers Extra response headers.
 */
export function makeResponse<T>(
  data: T,
  status = 200,
  headers: Record<string, string> = {},
): HttpResponse<T> {
  return {
    data,
    status,
    headers: { 'content-type': 'application/json', ...headers },
  }
}

// ── One-shot mock helpers ─────────────────────────────────────────────────────

/**
 * Queue a single resolved response on the mocked `httpRequest`.
 * Calls stack — invoke once per outbound HTTP call expected in the test.
 *
 * Requires `vi.mock('…/utils/http/index.ts')` at the top of your test file.
 */
export function mockHttpOnce<T>(data: T, status = 200): void {
  vi.mocked(httpModule.httpRequest).mockResolvedValueOnce(makeResponse(data, status))
}

/**
 * Queue a single rejection simulating a Daraja error response.
 *
 * @param message    Human-readable description.
 * @param statusCode HTTP status Daraja returned (default 400).
 * @param retryable  Whether the SDK would retry (default false).
 */
export function mockHttpError(message: string, statusCode = 400, retryable = false): void {
  vi.mocked(httpModule.httpRequest).mockRejectedValueOnce(
    Object.assign(new Error(message), {
      code: 'API_ERROR',
      statusCode,
      retryable,
      isPesafyError: true,
    }),
  )
}

/**
 * Queue a network-level failure (DNS, connection refused, etc.).
 */
export function mockNetworkError(message = 'fetch failed'): void {
  vi.mocked(httpModule.httpRequest).mockRejectedValueOnce(
    Object.assign(new Error(message), {
      code: 'NETWORK_ERROR',
      retryable: true,
      isPesafyError: true,
    }),
  )
}

/**
 * Queue a request timeout failure.
 */
export function mockTimeoutError(timeoutMs = 30_000): void {
  vi.mocked(httpModule.httpRequest).mockRejectedValueOnce(
    Object.assign(new Error(`Request timed out after ${timeoutMs} ms`), {
      code: 'TIMEOUT',
      retryable: true,
      isPesafyError: true,
    }),
  )
}

// ── Mock access & assertions ──────────────────────────────────────────────────

/**
 * Return the vitest mock fn for `httpRequest`.
 *
 * @example
 *   expect(getHttpMock()).toHaveBeenCalledTimes(2)
 *   expect(getHttpMock()).toHaveBeenNthCalledWith(
 *     1,
 *     expect.stringContaining('/oauth/v1/generate'),
 *     expect.objectContaining({ method: 'GET' }),
 *   )
 */
export function getHttpMock() {
  return vi.mocked(httpModule.httpRequest)
}

/**
 * Assert that `httpRequest` was called with a URL matching the given string or
 * regex, and optionally a specific HTTP method.
 *
 * @param urlPattern String (substring match) or RegExp.
 * @param method     Optional 'GET' | 'POST' check.
 * @param callIndex  Which call to inspect (0-based, default 0).
 */
export function assertHttpCalledWith(
  urlPattern: string | RegExp,
  method?: 'GET' | 'POST',
  callIndex = 0,
): void {
  const mock = getHttpMock()
  const call = mock.mock.calls[callIndex]

  if (!call) {
    throw new Error(
      `httpRequest was not called at index ${callIndex} (total calls: ${mock.mock.calls.length})`,
    )
  }

  const [url, opts] = call

  if (typeof urlPattern === 'string') {
    if (!url.includes(urlPattern)) {
      throw new Error(`Expected URL to include "${urlPattern}", got: "${url}"`)
    }
  } else {
    if (!urlPattern.test(url)) {
      throw new Error(`Expected URL to match ${String(urlPattern)}, got: "${url}"`)
    }
  }

  if (method && opts.method !== method) {
    throw new Error(`Expected method "${method}", got: "${opts.method}"`)
  }
}

/**
 * Reset mock call history and queued implementations.
 * Useful between `it` blocks when `mockReset: true` is not set globally.
 */
export function resetHttpMock(): void {
  getHttpMock().mockReset()
}
