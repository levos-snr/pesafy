import { describe, expect, it, vi } from 'vitest'
import { ROUTE_DEFINITIONS } from './shared/route-definitions'
import { adapterTestConfig } from '../../tests/helpers/mpesa-config'

vi.mock('../utils/http', () => ({
  httpRequest: vi.fn(),
  withDarajaHttp: <T>(opts: T) => opts,
}))

describe('nextjs adapter', () => {
  it('exports createMpesaHandlers and createMpesaNextHandlers alias', async () => {
    const mod = await import('./nextjs')
    expect(mod.createMpesaHandlers).toBeTypeOf('function')
    expect(mod.createMpesaNextHandlers).toBe(mod.createMpesaHandlers)
  })

  it('dispatch handles every canonical route method/path', async () => {
    const { createMpesaHandlers } = await import('./nextjs')
    const handlers = createMpesaHandlers(adapterTestConfig())
    for (const def of ROUTE_DEFINITIONS) {
      expect(handlers[def.method as 'GET' | 'POST' | 'PATCH' | 'DELETE']).toBeTypeOf('function')
    }
  })

  it('GET /mpesa/health returns ok', async () => {
    const { createMpesaHandlers } = await import('./nextjs')
    const { GET } = createMpesaHandlers(adapterTestConfig())
    const res = await GET(new Request('http://localhost/mpesa/health', { method: 'GET' }))
    expect(res.status).toBe(200)
    const body = (await res.json()) as { ok: boolean; environment: string }
    expect(body.ok).toBe(true)
    expect(body.environment).toBe('sandbox')
  })

  it('createStkPushHandler is a POST handler for stk.push', async () => {
    const { createStkPushHandler } = await import('./nextjs')
    const handler = createStkPushHandler(adapterTestConfig())
    const res = await handler(
      new Request('http://localhost/mpesa/stk/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      }),
    )
    expect(res.status).toBeGreaterThanOrEqual(400)
  })
})
