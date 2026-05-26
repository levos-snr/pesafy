import { describe, expect, it, vi } from 'vitest'
import { ROUTE_DEFINITIONS } from './shared/route-definitions'
import { adapterTestConfig } from '../../tests/helpers/mpesa-config'

vi.mock('../utils/http', () => ({
  httpRequest: vi.fn(),
  withDarajaHttp: <T>(opts: T) => opts,
}))

vi.mock('../mpesa/webhooks/signature-verifier', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../mpesa/webhooks/signature-verifier')>()
  return {
    ...actual,
    verifyWebhookIP: vi.fn(() => true),
    verifyWebhook: vi.fn(async () => ({ valid: true, ipValid: true, hmacValid: true, errors: [] })),
  }
})

describe('express adapter', () => {
  it('exports createMpesaRouter and alias createMpesaExpressRouter', async () => {
    const mod = await import('./express')
    expect(mod.createMpesaRouter).toBeTypeOf('function')
    expect(mod.createMpesaExpressRouter).toBe(mod.createMpesaRouter)
  })

  it('mounts all canonical routes on the router stack', async () => {
    const { createMpesaRouter } = await import('./express')
    const router = createMpesaRouter({ ...adapterTestConfig(), routePrefix: '/api' })
    const stack = (router as { stack?: { route?: { path: string } }[] }).stack ?? []
    const paths = stack
      .map((layer) => layer.route?.path)
      .filter((p): p is string => typeof p === 'string')
    for (const def of ROUTE_DEFINITIONS) {
      expect(paths).toContain(`/api${def.path}`)
    }
  })

  it('createMpesaExpressClient returns mpesa instance', async () => {
    const { createMpesaExpressClient } = await import('./express')
    const { mpesa } = createMpesaExpressClient(adapterTestConfig())
    expect(mpesa).toBeDefined()
    expect(mpesa.environment).toBe('sandbox')
  })

  it('GET /api/mpesa/health returns ok', async () => {
    const http = await import('node:http')
    const express = (await import('express')).default
    const { createMpesaRouter } = await import('./express')
    const app = express()
    app.use(express.json())
    app.use(createMpesaRouter({ ...adapterTestConfig(), routePrefix: '/api' }))
    const server = await new Promise<import('node:http').Server>((resolve) => {
      const s = app.listen(0, () => resolve(s))
    })
    const port = (server.address() as { port: number }).port
    try {
      const body = await new Promise<{ ok: boolean }>((resolve, reject) => {
        http
          .get(`http://127.0.0.1:${port}/api/mpesa/health`, (res) => {
            let data = ''
            res.on('data', (c) => (data += c))
            res.on('end', () => resolve(JSON.parse(data) as { ok: boolean }))
          })
          .on('error', reject)
      })
      expect(body.ok).toBe(true)
    } finally {
      await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())))
    }
  })
})
