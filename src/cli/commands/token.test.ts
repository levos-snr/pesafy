import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cmdToken } from './token'

describe('cli token', () => {
  const origFetch = globalThis.fetch

  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        text: async () => JSON.stringify({ access_token: 'test-token-abc' }),
      })),
    )
  })

  afterEach(() => {
    vi.stubGlobal('fetch', origFetch)
  })

  it('prints JSON when --json is set', async () => {
    const logs: string[] = []
    const orig = console.log
    console.log = (...args: unknown[]) => logs.push(args.join(' '))
    try {
      await cmdToken({
        args: [],
        json: true,
        env: {
          MPESA_CONSUMER_KEY: 'key',
          MPESA_CONSUMER_SECRET: 'secret',
          MPESA_ENVIRONMENT: 'sandbox',
        },
      })
    } finally {
      console.log = orig
    }
    expect(logs.some((l) => l.includes('test-token-abc'))).toBe(true)
  })
})
