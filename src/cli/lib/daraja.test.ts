import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchJson, getToken } from './daraja'

describe('daraja helpers', () => {
  const origFetch = globalThis.fetch

  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        status: 200,
        text: async () => 'not-json',
      })),
    )
  })

  afterEach(() => {
    vi.stubGlobal('fetch', origFetch)
  })

  it('fetchJson throws when response is not JSON', async () => {
    await expect(fetchJson('https://example.com', 'GET', {})).rejects.toThrow(/Non-JSON response/)
  })

  it('getToken throws when access_token is missing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        status: 200,
        text: async () => JSON.stringify({}),
      })),
    )
    await expect(getToken('k', 's', 'https://sandbox.safaricom.co.ke')).rejects.toThrow(
      /access_token/,
    )
  })
})
