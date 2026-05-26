import { describe, expect, it } from 'vitest'
import { getRoutePaths } from './shared/route-definitions'
import { adapterTestConfig } from '../../tests/helpers/mpesa-config'

describe('hono adapter', () => {
  it('exports createMpesaHono and createMpesaHonoRouter alias', async () => {
    const mod = await import('./hono')
    expect(mod.createMpesaHono).toBeTypeOf('function')
    expect(mod.createMpesaHonoRouter).toBe(mod.createMpesaHono)
  })

  it('route paths match canonical definitions', () => {
    const paths = getRoutePaths()
    expect(paths).toContain('/mpesa/stk/push')
    expect(paths).toContain('/mpesa/health')
    expect(paths).toHaveLength(30)
  })

  it('createMpesaHono returns a Hono instance', async () => {
    const { createMpesaHono } = await import('./hono')
    const app = createMpesaHono(adapterTestConfig())
    expect(app.fetch).toBeTypeOf('function')
  })

  it('GET /mpesa/health via fetch', async () => {
    const { createMpesaHono } = await import('./hono')
    const app = createMpesaHono(adapterTestConfig())
    const res = await app.request('http://localhost/mpesa/health')
    expect(res.status).toBe(200)
    const body = (await res.json()) as { ok: boolean }
    expect(body.ok).toBe(true)
  })

  it('POST /mpesa/stk/push returns 400 without amount', async () => {
    const { createMpesaHono } = await import('./hono')
    const app = createMpesaHono(adapterTestConfig())
    const res = await app.request('http://localhost/mpesa/stk/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phoneNumber: '254712345678' }),
    })
    expect(res.status).toBe(400)
  })

  it('mpesaMiddleware injects mpesa on context', async () => {
    const { Hono } = await import('hono')
    const { createMpesaHono, mpesaMiddleware } = await import('./hono')
    const config = adapterTestConfig()
    const root = new Hono()
    root.use('/api/*', mpesaMiddleware(config))
    root.route('/api', createMpesaHono(config))
    const res = await root.request('http://localhost/api/mpesa/health')
    expect(res.status).toBe(200)
  })
})
