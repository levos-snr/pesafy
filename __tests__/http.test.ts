import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IdempotencyManager } from '../src/core/idempotency'
import { runWithHttpContextAsync } from '../src/utils/http/context'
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
    await runWithHttpContextAsync({ idempotency: manager }, async () => {
      await httpRequest('https://example.com/api', { method: 'POST', body: { a: 1 } })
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

    await runWithHttpContextAsync({ idempotency: manager }, async () => {
      await httpRequest('https://example.com/api', {
        method: 'POST',
        body: { a: 1 },
        idempotencyKey: key,
      })
    })

    await expect(
      runWithHttpContextAsync({ idempotency: manager }, async () => {
        await httpRequest('https://example.com/api', {
          method: 'POST',
          body: { a: 2 },
          idempotencyKey: key,
        })
      }),
    ).rejects.toMatchObject({ code: 'IDEMPOTENCY_ERROR' })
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
