/**
 * Tests for src/adapters/shared/mount-fastify.ts
 *
 * Strategy:
 *  - Build a real Fastify instance and register registerMpesaRoutes as a plugin
 *  - Mock Mpesa methods and webhook guard
 *  - Verify route registration, response shapes, error formatting, prefix, and daraja response passthrough
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import Fastify from 'fastify'
import { registerMpesaRoutes, FASTIFY_ROUTE_PATHS } from './mount-fastify'
import type { MpesaAdapterConfig } from './types'

// ─── Mocks ────────────────────────────────────────────────────────────────────

vi.mock('../webhook-guard', () => ({
  guardWebhookRequest: vi.fn().mockResolvedValue(true),
}))

const mockMpesaInstance = {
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
}

vi.mock('../../mpesa', () => ({
  Mpesa: vi.fn(function MpesaMock() {
    return mockMpesaInstance
  }),
}))

import { guardWebhookRequest } from '../webhook-guard'
import { Mpesa } from '../../mpesa'

function getMockMpesa() {
  return mockMpesaInstance
}

const BASE_CONFIG: MpesaAdapterConfig = {
  consumerKey: 'key',
  consumerSecret: 'secret',
  environment: 'sandbox',
  callbackUrl: 'https://example.com/cb',
  resultUrl: 'https://example.com/result',
  queueTimeoutUrl: 'https://example.com/timeout',
}

async function buildApp(config: MpesaAdapterConfig = BASE_CONFIG) {
  const app = Fastify({ logger: false })
  await app.register(registerMpesaRoutes, config)
  await app.ready()
  return app
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(Mpesa).mockImplementation(function MpesaMock() {
    return mockMpesaInstance
  })
  vi.mocked(guardWebhookRequest).mockResolvedValue(true)
})

// ─── FASTIFY_ROUTE_PATHS ──────────────────────────────────────────────────────

describe('FASTIFY_ROUTE_PATHS', () => {
  it('exports a non-empty array', () => {
    expect(Array.isArray(FASTIFY_ROUTE_PATHS)).toBe(true)
    expect(FASTIFY_ROUTE_PATHS.length).toBeGreaterThan(0)
  })

  it('contains health path', () => {
    expect(FASTIFY_ROUTE_PATHS).toContain('/mpesa/health')
  })

  it('contains stk push path', () => {
    expect(FASTIFY_ROUTE_PATHS).toContain('/mpesa/stk/push')
  })
})

// ─── Plugin registration ──────────────────────────────────────────────────────

describe('plugin registration', () => {
  it('registers without error', async () => {
    await expect(buildApp()).resolves.toBeDefined()
  })

  it('decorates the Fastify instance with mpesa', async () => {
    const app = await buildApp()
    expect((app as unknown as { mpesa: unknown }).mpesa).toBeDefined()
  })
})

// ─── Health ───────────────────────────────────────────────────────────────────

describe('GET /mpesa/health', () => {
  it('returns 200 with ok:true and environment', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/mpesa/health' })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.ok).toBe(true)
    expect(body.environment).toBe('sandbox')
    expect(typeof body.ts).toBe('string')
  })
})

// ─── STK Push ────────────────────────────────────────────────────────────────

describe('POST /mpesa/stk/push', () => {
  it('returns 200 with ok:true and data on success', async () => {
    const app = await buildApp()
    const mpesa = getMockMpesa()
    vi.mocked(mpesa.stkPush).mockResolvedValue({ CheckoutRequestID: 'chk-1' } as never)

    const res = await app.inject({
      method: 'POST',
      url: '/mpesa/stk/push',
      payload: { amount: 100, phoneNumber: '0712345678' },
    })

    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.ok).toBe(true)
    expect(body.data.CheckoutRequestID).toBe('chk-1')
  })

  it('returns 400 with VALIDATION_ERROR when amount is missing', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/mpesa/stk/push',
      payload: { phoneNumber: '0712345678' },
    })
    expect(res.statusCode).toBe(400)
    const body = res.json()
    expect(body.ok).toBe(false)
    expect(body.error).toBe('VALIDATION_ERROR')
  })

  it('returns 400 when phoneNumber is missing', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/mpesa/stk/push',
      payload: { amount: 100 },
    })
    expect(res.statusCode).toBe(400)
  })

  it('returns 500 on unexpected error', async () => {
    const app = await buildApp()
    const mpesa = getMockMpesa()
    vi.mocked(mpesa.stkPush).mockRejectedValue(new Error('network failure'))

    const res = await app.inject({
      method: 'POST',
      url: '/mpesa/stk/push',
      payload: { amount: 100, phoneNumber: '0712345678' },
    })
    expect(res.statusCode).toBe(500)
    expect(res.json().error).toBe('INTERNAL_ERROR')
  })
})

// ─── STK Query ────────────────────────────────────────────────────────────────

describe('POST /mpesa/stk/query', () => {
  it('returns 200 on success', async () => {
    const app = await buildApp()
    const mpesa = getMockMpesa()
    vi.mocked(mpesa.stkQuery).mockResolvedValue({ ResultCode: '0' } as never)

    const res = await app.inject({
      method: 'POST',
      url: '/mpesa/stk/query',
      payload: { checkoutRequestId: 'chk-1' },
    })
    expect(res.statusCode).toBe(200)
  })

  it('returns 400 when checkoutRequestId missing', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'POST', url: '/mpesa/stk/query', payload: {} })
    expect(res.statusCode).toBe(400)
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
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/mpesa/stk/callback',
      payload,
    })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.ResultCode).toBe(0)
  })

  it('returns 403 when webhook guard fails', async () => {
    vi.mocked(guardWebhookRequest).mockResolvedValue(false)

    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/mpesa/stk/callback',
      payload,
    })
    expect(res.statusCode).toBe(403)
    expect(res.json().error).toBe('AUTH_FAILED')
  })
})

// ─── C2B ─────────────────────────────────────────────────────────────────────

describe('POST /mpesa/c2b/register', () => {
  it('returns 200 on success', async () => {
    const app = await buildApp()
    const mpesa = getMockMpesa()
    vi.mocked(mpesa.registerC2BUrls).mockResolvedValue({ ResponseCode: '0' } as never)

    const res = await app.inject({
      method: 'POST',
      url: '/mpesa/c2b/register',
      payload: {
        shortCode: '600123',
        confirmationUrl: 'https://a.com',
        validationUrl: 'https://b.com',
      },
    })
    expect(res.statusCode).toBe(200)
  })
})

// ─── Balance ─────────────────────────────────────────────────────────────────

describe('POST /mpesa/balance/query', () => {
  it('returns 200 on success', async () => {
    const app = await buildApp()
    const mpesa = getMockMpesa()
    vi.mocked(mpesa.accountBalance).mockResolvedValue({} as never)

    const res = await app.inject({
      method: 'POST',
      url: '/mpesa/balance/query',
      payload: { partyA: '600123', identifierType: '4' },
    })
    expect(res.statusCode).toBe(200)
  })
})

// ─── Reversal ─────────────────────────────────────────────────────────────────

describe('POST /mpesa/reversal/request', () => {
  it('returns 200 on success', async () => {
    const app = await buildApp()
    const mpesa = getMockMpesa()
    vi.mocked(mpesa.reverseTransaction).mockResolvedValue({} as never)

    const res = await app.inject({
      method: 'POST',
      url: '/mpesa/reversal/request',
      payload: { transactionId: 'TX1', receiverParty: '600123', amount: 500 },
    })
    expect(res.statusCode).toBe(200)
  })

  it('returns 400 when transactionId is missing', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/mpesa/reversal/request',
      payload: { receiverParty: '600123', amount: 500 },
    })
    expect(res.statusCode).toBe(400)
  })
})

// ─── Route prefix ─────────────────────────────────────────────────────────────

describe('routePrefix', () => {
  it('mounts routes under the given prefix', async () => {
    const app = await buildApp({ ...BASE_CONFIG, routePrefix: '/v1' })
    const res = await app.inject({ method: 'GET', url: '/v1/mpesa/health' })
    expect(res.statusCode).toBe(200)
    expect(res.json().ok).toBe(true)
  })

  it('original path is not accessible when prefix is set', async () => {
    const app = await buildApp({ ...BASE_CONFIG, routePrefix: '/v1' })
    const res = await app.inject({ method: 'GET', url: '/mpesa/health' })
    expect(res.statusCode).toBe(404)
  })
})

// ─── Daraja response passthrough ─────────────────────────────────────────────

describe('daraja response passthrough', () => {
  it('webhook result endpoint returns Daraja-shaped body (no ok wrapper)', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/mpesa/stk/callback',
      payload: { Body: {} }, // empty body → early return
    })
    const body = res.json()
    // daraja response shape: { ResultCode, ResultDesc } — no 'ok' key
    expect(body).toHaveProperty('ResultCode')
    expect(body).not.toHaveProperty('ok')
  })
})

// ─── Bills endpoints ─────────────────────────────────────────────────────────

describe('Bills endpoints', () => {
  it('POST /mpesa/bills/optin returns 200', async () => {
    const app = await buildApp()
    vi.mocked(getMockMpesa().billManagerOptIn).mockResolvedValue({} as never)
    const res = await app.inject({ method: 'POST', url: '/mpesa/bills/optin', payload: {} })
    expect(res.statusCode).toBe(200)
  })

  it('PATCH /mpesa/bills/optin returns 200', async () => {
    const app = await buildApp()
    vi.mocked(getMockMpesa().updateOptIn).mockResolvedValue({} as never)
    const res = await app.inject({ method: 'PATCH', url: '/mpesa/bills/optin', payload: {} })
    expect(res.statusCode).toBe(200)
  })

  it('DELETE /mpesa/bills/invoice returns 200', async () => {
    const app = await buildApp()
    vi.mocked(getMockMpesa().cancelInvoice).mockResolvedValue({} as never)
    const res = await app.inject({ method: 'DELETE', url: '/mpesa/bills/invoice', payload: {} })
    expect(res.statusCode).toBe(200)
  })
})
