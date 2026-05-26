import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IdempotencyManager } from '../../core/idempotency'
import { PesafyError } from '../errors'
import { httpRequest, withDarajaHttp } from '../../utils/http'

describe('httpRequest', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () => JSON.stringify({ ok: true }),
      }),
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('injects Idempotency-Key on POST when manager enabled', async () => {
    const manager = new IdempotencyManager({ enabled: true })
    await httpRequest('https://example.com/api', {
      method: 'POST',
      body: { a: 1 },
      idempotency: manager,
    })
    const fetchMock = vi.mocked(fetch)
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit
    const headers = init.headers as Record<string, string>
    expect(headers['Idempotency-Key']).toBeDefined()
    expect(headers['Idempotency-Key']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    )
  })

  it('throws IDEMPOTENCY_ERROR on duplicate key', async () => {
    const manager = new IdempotencyManager({ enabled: true })
    const key = 'fixed-key-12345678-1234-1234-1234-123456789012'

    await httpRequest('https://example.com/api', {
      method: 'POST',
      body: { a: 1 },
      idempotencyKey: key,
      idempotency: manager,
    })

    await expect(
      httpRequest('https://example.com/api', {
        method: 'POST',
        body: { a: 2 },
        idempotencyKey: key,
        idempotency: manager,
      }),
    ).rejects.toMatchObject({ code: 'IDEMPOTENCY_ERROR' })
  })

  it('concurrent POSTs use separate idempotency managers without cross-contamination', async () => {
    const managerA = new IdempotencyManager({ enabled: true })
    const managerB = new IdempotencyManager({ enabled: true })

    await Promise.all([
      httpRequest('https://example.com/a', {
        method: 'POST',
        body: { route: 'a' },
        idempotency: managerA,
      }),
      httpRequest('https://example.com/b', {
        method: 'POST',
        body: { route: 'b' },
        idempotency: managerB,
      }),
    ])

    const fetchMock = vi.mocked(fetch)
    expect(fetchMock).toHaveBeenCalledTimes(2)

    const keyA = (fetchMock.mock.calls[0]?.[1] as RequestInit).headers as Record<string, string>
    const keyB = (fetchMock.mock.calls[1]?.[1] as RequestInit).headers as Record<string, string>
    expect(keyA['Idempotency-Key']).toBeDefined()
    expect(keyB['Idempotency-Key']).toBeDefined()
    expect(keyA['Idempotency-Key']).not.toBe(keyB['Idempotency-Key'])
  })

  it('retries on 503 then succeeds', async () => {
    const fetchMock = vi.mocked(fetch)
    fetchMock
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () => JSON.stringify({ errorMessage: 'busy' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () => JSON.stringify({ ok: true }),
      })

    const { data } = await httpRequest<{ ok: boolean }>('https://example.com/api', {
      method: 'POST',
      body: {},
      retries: 1,
      retryDelay: 1,
    })

    expect(data.ok).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('GET succeeds without a body', async () => {
    const { data, status } = await httpRequest<{ ok: boolean }>('https://example.com/api', {
      method: 'GET',
    })
    expect(status).toBe(200)
    expect(data.ok).toBe(true)
  })

  it('uses explicit Idempotency-Key when manager is disabled', async () => {
    await httpRequest('https://example.com/api', {
      method: 'POST',
      body: {},
      idempotencyKey: 'my-key',
    })
    const headers = (vi.mocked(fetch).mock.calls[0]?.[1] as RequestInit).headers as Record<
      string,
      string
    >
    expect(headers['Idempotency-Key']).toBe('my-key')
  })

  it('throws API_ERROR on non-retryable 400', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: false,
      status: 400,
      headers: new Headers({ 'content-type': 'application/json' }),
      text: async () => JSON.stringify({ errorMessage: 'bad request', requestId: 'rid-1' }),
    })
    await expect(
      httpRequest('https://example.com/api', { method: 'POST', body: {}, retries: 0 }),
    ).rejects.toMatchObject({
      code: 'API_ERROR',
      statusCode: 400,
      requestId: 'rid-1',
      retryable: false,
    })
  })

  it('throws TIMEOUT on AbortError after retries exhausted', async () => {
    vi.mocked(fetch).mockRejectedValue(Object.assign(new Error('aborted'), { name: 'AbortError' }))
    await expect(
      httpRequest('https://example.com/api', {
        method: 'POST',
        body: {},
        retries: 0,
        timeout: 5,
      }),
    ).rejects.toMatchObject({ code: 'TIMEOUT', retryable: true })
  })

  it('throws NETWORK_ERROR on generic fetch failure', async () => {
    vi.mocked(fetch).mockRejectedValue(new Error('ECONNRESET'))
    await expect(
      httpRequest('https://example.com/api', { method: 'GET', retries: 0 }),
    ).rejects.toMatchObject({ code: 'NETWORK_ERROR', retryable: true })
  })

  it('parses non-JSON success bodies as text', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'text/plain' }),
      text: async () => 'plain-ok',
    })
    const { data } = await httpRequest<string>('https://example.com/api', { method: 'GET' })
    expect(data).toBe('plain-ok')
  })

  it('releases idempotency key when retries are exhausted', async () => {
    const manager = new IdempotencyManager({ enabled: true })
    const release = vi.spyOn(manager, 'release')
    vi.mocked(fetch).mockResolvedValue({
      ok: false,
      status: 503,
      headers: new Headers({ 'content-type': 'application/json' }),
      text: async () => JSON.stringify({ errorMessage: 'busy' }),
    })
    await expect(
      httpRequest('https://example.com/api', {
        method: 'POST',
        body: {},
        idempotency: manager,
        retries: 0,
      }),
    ).rejects.toBeInstanceOf(PesafyError)
    expect(release).toHaveBeenCalled()
  })

  it('falls back when response JSON parsing throws', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      text: async () => '{not-json',
    })
    const { data } = await httpRequest('https://example.com/api', { method: 'GET' })
    expect(data).toBe('{not-json')
  })

  it('logSafeUrl handles invalid URLs in retry logs', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const fetchMock = vi.mocked(fetch)
    fetchMock
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () => JSON.stringify({ ResponseDescription: 'busy' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () => JSON.stringify({ ok: true }),
      })

    await httpRequest('not-a-valid-url?secret=1', {
      method: 'POST',
      body: {},
      retries: 1,
      retryDelay: 1,
    })

    expect(warn.mock.calls[0]?.[0]).toContain('not-a-valid-url')
    warn.mockRestore()
  })
})

describe('withDarajaHttp', () => {
  it('returns options unchanged when idempotency is absent', () => {
    const opts = { method: 'POST' as const, body: { a: 1 } }
    expect(withDarajaHttp(opts)).toBe(opts)
  })

  it('merges idempotency manager into options', () => {
    const manager = new IdempotencyManager({ enabled: true })
    const opts = { method: 'POST' as const }
    expect(withDarajaHttp(opts, { idempotency: manager })).toEqual({
      ...opts,
      idempotency: manager,
    })
  })
})
