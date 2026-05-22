import Fastify from 'fastify'
import { describe, expect, it, vi } from 'vitest'
import { ROUTE_DEFINITIONS } from './shared/route-definitions'
import { adapterTestConfig } from '../../tests/helpers/mpesa-config'

vi.mock('../utils/http', () => ({
  httpRequest: vi.fn(),
  withDarajaHttp: <T>(opts: T) => opts,
}))

describe('fastify adapter', () => {
  it('exports registerMpesaPlugin', async () => {
    const mod = await import('./fastify')
    expect(mod.registerMpesaPlugin).toBeTypeOf('function')
  })

  it('mount module exports same paths as canonical definitions', async () => {
    const { FASTIFY_ROUTE_PATHS } = await import('./shared/mount-fastify')
    expect(FASTIFY_ROUTE_PATHS).toHaveLength(ROUTE_DEFINITIONS.length)
    for (const def of ROUTE_DEFINITIONS) {
      expect(FASTIFY_ROUTE_PATHS).toContain(def.path)
    }
  })

  it('GET /mpesa/health returns ok', async () => {
    const { registerMpesaPlugin } = await import('./fastify')
    const app = Fastify()
    await app.register(registerMpesaPlugin, adapterTestConfig())
    const res = await app.inject({ method: 'GET', url: '/mpesa/health' })
    expect(res.statusCode).toBe(200)
    const body = res.json() as { ok: boolean; environment: string }
    expect(body.ok).toBe(true)
    expect(body.environment).toBe('sandbox')
    await app.close()
  })
})
