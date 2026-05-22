import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IdempotencyManager } from '../src/core/idempotency'
import { httpRequest } from '../src/utils/http'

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
})
