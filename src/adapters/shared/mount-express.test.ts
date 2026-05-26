/**
 * Tests for src/adapters/shared/mount-express.ts
 *
 * Strategy:
 *  - Use supertest against a real Express app mounted with mountExpressRoutes
 *  - Mock all Mpesa methods and webhook guard
 *  - Verify routes are registered, method enforcement, error formatting, and response shapes
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import express from 'express'
import request from 'supertest'
import { mountExpressRoutes, EXPRESS_ROUTE_PATHS } from './mount-express'
import type { MpesaAdapterConfig } from './types'

// ─── Mocks ────────────────────────────────────────────────────────────────────

vi.mock('../webhook-guard', () => ({
  guardWebhookRequest: vi.fn().mockResolvedValue(true),
}))

import { guardWebhookRequest } from '../webhook-guard'

const mockMpesa = {
  stkPush: vi.fn(),
  stkQuery: vi.fn(),
  registerC2BUrls: vi.fn(),
  simulateC2B: vi.fn(),
  accountBalance: vi.fn(),
  generateDynamicQR: vi.fn(),
  reverseTransaction: vi.fn(),
  transactionStatus: vi.fn(),
  remitTax: vi.fn(),
  b2bExpressCheckout: vi.fn(),
  b2cPayment: vi.fn(),
  b2cDisbursement: vi.fn(),
  billManagerOptIn: vi.fn(),
  updateOptIn: vi.fn(),
  sendInvoice: vi.fn(),
  cancelInvoice: vi.fn(),
  sendBulkInvoices: vi.fn(),
  cancelBulkInvoices: vi.fn(),
  reconcilePayment: vi.fn(),
  environment: 'sandbox',
} as unknown as import('../../src/mpesa').Mpesa

const BASE_CONFIG: MpesaAdapterConfig = {
  consumerKey: 'key',
  consumerSecret: 'secret',
  environment: 'sandbox',
  callbackUrl: 'https://example.com/cb',
  resultUrl: 'https://example.com/result',
  queueTimeoutUrl: 'https://example.com/timeout',
}

function buildApp(config: MpesaAdapterConfig = BASE_CONFIG) {
  const app = express()
  app.use(express.json())
  const router = mountExpressRoutes(mockMpesa, config)
  app.use(router)
  return app
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(guardWebhookRequest).mockResolvedValue(true)
})

// ─── Route registration ───────────────────────────────────────────────────────

describe('EXPRESS_ROUTE_PATHS', () => {
  it('exports a non-empty array of paths', () => {
    expect(Array.isArray(EXPRESS_ROUTE_PATHS)).toBe(true)
    expect(EXPRESS_ROUTE_PATHS.length).toBeGreaterThan(0)
  })

  it('includes the health path', () => {
    expect(EXPRESS_ROUTE_PATHS).toContain('/mpesa/health')
  })

  it('includes stk push path', () => {
    expect(EXPRESS_ROUTE_PATHS).toContain('/mpesa/stk/push')
  })
})

// ─── Health endpoint ──────────────────────────────────────────────────────────

describe('GET /mpesa/health', () => {
  it('returns 200 with ok:true', async () => {
    const res = await request(buildApp()).get('/mpesa/health')
    expect(res.status).toBe(200)
    expect(res.body.ok).toBe(true)
    expect(res.body.environment).toBe('sandbox')
    expect(typeof res.body.ts).toBe('string')
  })
})

// ─── STK Push ────────────────────────────────────────────────────────────────

describe('POST /mpesa/stk/push', () => {
  it('returns 200 with ok:true and data on success', async () => {
    vi.mocked(mockMpesa.stkPush).mockResolvedValue({ CheckoutRequestID: 'req-1' } as never)
    const res = await request(buildApp())
      .post('/mpesa/stk/push')
      .send({ amount: 100, phoneNumber: '0712345678' })

    expect(res.status).toBe(200)
    expect(res.body.ok).toBe(true)
    expect(res.body.data.CheckoutRequestID).toBe('req-1')
  })

  it('returns 400 with VALIDATION_ERROR when amount is missing', async () => {
    const res = await request(buildApp())
      .post('/mpesa/stk/push')
      .send({ phoneNumber: '0712345678' })

    expect(res.status).toBe(400)
    expect(res.body.ok).toBe(false)
    expect(res.body.error).toBe('VALIDATION_ERROR')
  })

  it('returns 400 when phoneNumber is missing', async () => {
    const res = await request(buildApp()).post('/mpesa/stk/push').send({ amount: 100 })
    expect(res.status).toBe(400)
    expect(res.body.error).toBe('VALIDATION_ERROR')
  })

  it('returns 500 on unexpected Mpesa error', async () => {
    vi.mocked(mockMpesa.stkPush).mockRejectedValue(new Error('network failure'))
    const res = await request(buildApp())
      .post('/mpesa/stk/push')
      .send({ amount: 100, phoneNumber: '0712345678' })
    expect(res.status).toBe(500)
    expect(res.body.error).toBe('INTERNAL_ERROR')
  })
})

// ─── STK Query ────────────────────────────────────────────────────────────────

describe('POST /mpesa/stk/query', () => {
  it('returns 200 on success', async () => {
    vi.mocked(mockMpesa.stkQuery).mockResolvedValue({ ResultCode: '0' } as never)
    const res = await request(buildApp())
      .post('/mpesa/stk/query')
      .send({ checkoutRequestId: 'chk-1' })
    expect(res.status).toBe(200)
    expect(res.body.ok).toBe(true)
  })

  it('returns 400 when checkoutRequestId is missing', async () => {
    const res = await request(buildApp()).post('/mpesa/stk/query').send({})
    expect(res.status).toBe(400)
  })
})

// ─── STK Callback (webhook) ───────────────────────────────────────────────────

describe('POST /mpesa/stk/callback', () => {
  const payload = {
    Body: {
      stkCallback: {
        CheckoutRequestID: 'chk-1',
        MerchantRequestID: 'mrch-1',
        ResultCode: 0,
        ResultDesc: 'Success',
        CallbackMetadata: { Item: [] },
      },
    },
  }

  it('returns 200 ResultCode 0 on valid callback', async () => {
    const res = await request(buildApp()).post('/mpesa/stk/callback').send(payload)
    expect(res.status).toBe(200)
    expect(res.body.ResultCode).toBe(0)
  })

  it('returns 403 when webhook guard fails', async () => {
    vi.mocked(guardWebhookRequest).mockResolvedValue(false)

    const res = await request(buildApp()).post('/mpesa/stk/callback').send(payload)
    expect(res.status).toBe(403)
    expect(res.body.error).toBe('AUTH_FAILED')
  })

  it('uses rawBody buffer when present on request', async () => {
    const app = express()
    app.use(
      express.json({
        verify: (req, _res, buf) => {
          ;(req as express.Request & { rawBody?: Buffer }).rawBody = buf
        },
      }),
    )
    app.use(mountExpressRoutes(mockMpesa, BASE_CONFIG))
    const res = await request(app).post('/mpesa/stk/callback').send(payload)
    expect(res.status).toBe(200)
  })
})

// ─── C2B Register ─────────────────────────────────────────────────────────────

describe('POST /mpesa/c2b/register', () => {
  it('returns 200 on success', async () => {
    vi.mocked(mockMpesa.registerC2BUrls).mockResolvedValue({ ResponseCode: '0' } as never)
    const res = await request(buildApp()).post('/mpesa/c2b/register').send({
      shortCode: '600123',
      confirmationUrl: 'https://example.com/confirm',
      validationUrl: 'https://example.com/validate',
    })
    expect(res.status).toBe(200)
    expect(res.body.ok).toBe(true)
  })
})

// ─── Balance Query ────────────────────────────────────────────────────────────

describe('POST /mpesa/balance/query', () => {
  it('returns 200 on success', async () => {
    vi.mocked(mockMpesa.accountBalance).mockResolvedValue({ Result: {} } as never)
    const res = await request(buildApp())
      .post('/mpesa/balance/query')
      .send({ partyA: '600123', identifierType: '4' })
    expect(res.status).toBe(200)
    expect(res.body.ok).toBe(true)
  })
})

// ─── QR Generate ─────────────────────────────────────────────────────────────

describe('POST /mpesa/qr/generate', () => {
  it('returns 200 on success', async () => {
    vi.mocked(mockMpesa.generateDynamicQR).mockResolvedValue({ QRCode: 'abc' } as never)
    const res = await request(buildApp())
      .post('/mpesa/qr/generate')
      .send({ MerchantName: 'Test', RefNo: 'INV001', Amount: 100, TrxCode: 'PB', CPI: '174379' })
    expect(res.status).toBe(200)
  })
})

// ─── Reversal ─────────────────────────────────────────────────────────────────

describe('POST /mpesa/reversal/request', () => {
  it('returns 200 on success', async () => {
    vi.mocked(mockMpesa.reverseTransaction).mockResolvedValue({} as never)
    const res = await request(buildApp()).post('/mpesa/reversal/request').send({
      transactionId: 'TX1',
      receiverParty: '600123',
      amount: 100,
    })
    expect(res.status).toBe(200)
  })

  it('returns 400 when transactionId missing', async () => {
    const res = await request(buildApp())
      .post('/mpesa/reversal/request')
      .send({ receiverParty: '600123', amount: 100 })
    expect(res.status).toBe(400)
  })
})

// ─── Route prefix support ─────────────────────────────────────────────────────

describe('routePrefix', () => {
  it('mounts routes under the given prefix', async () => {
    const app = express()
    app.use(express.json())
    const router = mountExpressRoutes(mockMpesa, { ...BASE_CONFIG, routePrefix: '/v1' })
    app.use(router)

    const res = await request(app).get('/v1/mpesa/health')
    expect(res.status).toBe(200)
    expect(res.body.ok).toBe(true)
  })

  it('original path is not accessible when prefix is set', async () => {
    const app = express()
    app.use(express.json())
    const router = mountExpressRoutes(mockMpesa, { ...BASE_CONFIG, routePrefix: '/v1' })
    app.use(router)

    const res = await request(app).get('/mpesa/health')
    expect(res.status).toBe(404)
  })
})

// ─── Router reuse ─────────────────────────────────────────────────────────────

describe('mountExpressRoutes with existing router', () => {
  it('uses a provided router instead of creating a new one', async () => {
    const existingRouter = express.Router()
    const returned = mountExpressRoutes(mockMpesa, BASE_CONFIG, existingRouter)
    expect(returned).toBe(existingRouter)
  })
})

// ─── Bills endpoints ─────────────────────────────────────────────────────────

describe('Bills endpoints', () => {
  it('POST /mpesa/bills/optin returns 200', async () => {
    vi.mocked(mockMpesa.billManagerOptIn).mockResolvedValue({} as never)
    const res = await request(buildApp()).post('/mpesa/bills/optin').send({ shortCode: '600123' })
    expect(res.status).toBe(200)
  })

  it('PATCH /mpesa/bills/optin returns 200', async () => {
    vi.mocked(mockMpesa.updateOptIn).mockResolvedValue({} as never)
    const res = await request(buildApp()).patch('/mpesa/bills/optin').send({ shortCode: '600123' })
    expect(res.status).toBe(200)
  })

  it('POST /mpesa/bills/invoice returns 200', async () => {
    vi.mocked(mockMpesa.sendInvoice).mockResolvedValue({} as never)
    const res = await request(buildApp()).post('/mpesa/bills/invoice').send({})
    expect(res.status).toBe(200)
  })

  it('DELETE /mpesa/bills/invoice returns 200', async () => {
    vi.mocked(mockMpesa.cancelInvoice).mockResolvedValue({} as never)
    const res = await request(buildApp()).delete('/mpesa/bills/invoice').send({})
    expect(res.status).toBe(200)
  })
})
