import { describe, expect, it, vi } from 'vitest'
import { ROUTE_DEFINITIONS } from './shared/route-definitions'
import { adapterTestConfig } from '../../tests/helpers/mpesa-config'

vi.mock('../utils/http', () => ({
  httpRequest: vi.fn(),
  withDarajaHttp: <T>(opts: T) => opts,
}))

vi.mock('../webhook-guard', () => ({
  guardWebhookRequest: vi.fn().mockResolvedValue(true),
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

  it('createStkCallbackHandler returns Daraja JSON from raw body', async () => {
    const { createStkCallbackHandler } = await import('./nextjs')
    const handler = createStkCallbackHandler(adapterTestConfig())
    const payload = {
      Body: {
        stkCallback: {
          CheckoutRequestID: 'chk-1',
          MerchantRequestID: 'mrch-1',
          ResultCode: 0,
          ResultDesc: 'OK',
          CallbackMetadata: { Item: [] },
        },
      },
    }
    const res = await handler(
      new Request('http://localhost/mpesa/stk/callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
    )
    expect(res.status).toBe(200)
    const body = (await res.json()) as { ResultCode: number }
    expect(body.ResultCode).toBe(0)
  })

  it('createC2BValidationHandler accepts validation with string ResultCode', async () => {
    const { createC2BValidationHandler } = await import('./nextjs')
    const handler = createC2BValidationHandler(adapterTestConfig())
    const res = await handler(
      new Request('http://localhost/mpesa/c2b/validation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ TransID: 'TX1' }),
      }),
    )
    expect(res.status).toBe(200)
    const body = (await res.json()) as { ResultCode: string }
    expect(body.ResultCode).toBe('0')
  })

  it('createBalanceResultHandler returns daraja accepted', async () => {
    const { createBalanceResultHandler } = await import('./nextjs')
    const handler = createBalanceResultHandler(adapterTestConfig())
    const res = await handler(
      new Request('http://localhost/mpesa/balance/result', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ Result: { ResultCode: 0 } }),
      }),
    )
    expect(res.status).toBe(200)
  })

  it('exports dedicated result handlers', async () => {
    const mod = await import('./nextjs')
    const config = adapterTestConfig()
    expect(mod.createReversalResultHandler(config)).toBeTypeOf('function')
    expect(mod.createB2BCallbackHandler(config)).toBeTypeOf('function')
    expect(mod.createB2CResultHandler(config)).toBeTypeOf('function')
    expect(mod.createTaxResultHandler(config)).toBeTypeOf('function')
    expect(mod.createB2CDisbursementResultHandler(config)).toBeTypeOf('function')
    expect(mod.createTxStatusResultHandler(config)).toBeTypeOf('function')
    expect(mod.createStkQueryHandler(config)).toBeTypeOf('function')
    expect(mod.createC2BConfirmationHandler(config)).toBeTypeOf('function')
  })
})
