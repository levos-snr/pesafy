/**
 * Tests for src/adapters/shared/mount-hono.ts
 *
 * Strategy:
 *  - Mock Mpesa constructor so mountHonoRoutes uses our stubbed instance
 *  - Mock guardWebhookRequest to control webhook auth
 *  - Use Hono's app.request() for zero-dependency in-process testing
 *  - Verify route registration, response shapes, error formatting,
 *    prefix support, daraja passthrough, and IP extraction
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mountHonoRoutes, HONO_ROUTE_PATHS } from './mount-hono'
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

// ─── Config & helpers ─────────────────────────────────────────────────────────

const BASE_CONFIG: MpesaAdapterConfig = {
  consumerKey: 'key',
  consumerSecret: 'secret',
  environment: 'sandbox',
  callbackUrl: 'https://example.com/cb',
  resultUrl: 'https://example.com/result',
  queueTimeoutUrl: 'https://example.com/timeout',
}

function makeApp(config: MpesaAdapterConfig = BASE_CONFIG) {
  return mountHonoRoutes(config)
}

/** Send a request through the Hono app and parse the JSON response. */
async function req(
  app: ReturnType<typeof mountHonoRoutes>,
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
) {
  const init: RequestInit = { method, headers: { 'Content-Type': 'application/json', ...headers } }
  if (body !== undefined) init.body = JSON.stringify(body)
  const res = await app.request(path, init)
  const contentType = res.headers.get('content-type') ?? ''
  const text = await res.text()
  const parsed =
    contentType.includes('application/json') && text ? (JSON.parse(text) as unknown) : text
  return { status: res.status, body: parsed }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(Mpesa).mockImplementation(function MpesaMock() {
    return mockMpesaInstance
  })
  vi.mocked(guardWebhookRequest).mockResolvedValue(true)
})

// ─── HONO_ROUTE_PATHS ─────────────────────────────────────────────────────────

describe('HONO_ROUTE_PATHS', () => {
  it('exports a non-empty array', () => {
    expect(Array.isArray(HONO_ROUTE_PATHS)).toBe(true)
    expect(HONO_ROUTE_PATHS.length).toBeGreaterThan(0)
  })

  it('includes /mpesa/health', () => {
    expect(HONO_ROUTE_PATHS).toContain('/mpesa/health')
  })

  it('includes /mpesa/stk/push', () => {
    expect(HONO_ROUTE_PATHS).toContain('/mpesa/stk/push')
  })
})

// ─── mountHonoRoutes return type ──────────────────────────────────────────────

describe('mountHonoRoutes', () => {
  it('returns a Hono app (has a request method)', () => {
    const app = makeApp()
    expect(typeof app.request).toBe('function')
  })

  it('returns a new app on every call', () => {
    const a = makeApp()
    const b = makeApp()
    expect(a).not.toBe(b)
  })
})

// ─── Health ───────────────────────────────────────────────────────────────────

describe('GET /mpesa/health', () => {
  it('returns 200 with ok and environment', async () => {
    const { status, body } = await req(makeApp(), 'GET', '/mpesa/health')
    expect(status).toBe(200)
    expect(body.ok).toBe(true)
    expect(body.environment).toBe('sandbox')
    expect(typeof body.ts).toBe('string')
  })
})

// ─── STK Push ────────────────────────────────────────────────────────────────

describe('POST /mpesa/stk/push', () => {
  it('returns 200 with ok:true and data', async () => {
    vi.mocked(mockMpesaInstance.stkPush).mockResolvedValue({ CheckoutRequestID: 'chk-1' } as never)
    const { status, body } = await req(makeApp(), 'POST', '/mpesa/stk/push', {
      amount: 100,
      phoneNumber: '0712345678',
    })
    expect(status).toBe(200)
    expect(body.ok).toBe(true)
    expect(body.data.CheckoutRequestID).toBe('chk-1')
  })

  it('returns 400 VALIDATION_ERROR when amount missing', async () => {
    const { status, body } = await req(makeApp(), 'POST', '/mpesa/stk/push', {
      phoneNumber: '0712345678',
    })
    expect(status).toBe(400)
    expect(body.ok).toBe(false)
    expect(body.error).toBe('VALIDATION_ERROR')
  })

  it('returns 400 when phoneNumber missing', async () => {
    const { status, body } = await req(makeApp(), 'POST', '/mpesa/stk/push', { amount: 50 })
    expect(status).toBe(400)
    expect(body.error).toBe('VALIDATION_ERROR')
  })

  it('returns 400 when amount is 0', async () => {
    const { status } = await req(makeApp(), 'POST', '/mpesa/stk/push', {
      amount: 0,
      phoneNumber: '0712345678',
    })
    expect(status).toBe(400)
  })

  it('returns 500 on unexpected mpesa error', async () => {
    vi.mocked(mockMpesaInstance.stkPush).mockRejectedValue(new Error('network failure'))
    const { status, body } = await req(makeApp(), 'POST', '/mpesa/stk/push', {
      amount: 100,
      phoneNumber: '0712345678',
    })
    expect(status).toBe(500)
    expect(body.error).toBe('INTERNAL_ERROR')
  })
})

// ─── STK Query ────────────────────────────────────────────────────────────────

describe('POST /mpesa/stk/query', () => {
  it('returns 200 on success', async () => {
    vi.mocked(mockMpesaInstance.stkQuery).mockResolvedValue({ ResultCode: '0' } as never)
    const { status, body } = await req(makeApp(), 'POST', '/mpesa/stk/query', {
      checkoutRequestId: 'chk-1',
    })
    expect(status).toBe(200)
    expect(body.ok).toBe(true)
  })

  it('returns 400 when checkoutRequestId missing', async () => {
    const { status } = await req(makeApp(), 'POST', '/mpesa/stk/query', {})
    expect(status).toBe(400)
  })
})

// ─── STK Callback ────────────────────────────────────────────────────────────

describe('POST /mpesa/stk/callback', () => {
  const successPayload = {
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

  it('returns 200 with Daraja ResultCode 0 on valid callback', async () => {
    const { status, body } = await req(makeApp(), 'POST', '/mpesa/stk/callback', successPayload)
    expect(status).toBe(200)
    expect(body.ResultCode).toBe(0)
    // Daraja response — no 'ok' wrapper
    expect(body.ok).toBeUndefined()
  })

  it('returns 403 when webhook guard fails', async () => {
    vi.mocked(guardWebhookRequest).mockResolvedValue(false)
    const { status, body } = await req(makeApp(), 'POST', '/mpesa/stk/callback', successPayload)
    expect(status).toBe(403)
    expect(body.error).toBe('AUTH_FAILED')
  })

  it('fires onStkSuccess hook', async () => {
    const onStkSuccess = vi.fn().mockResolvedValue(undefined)
    const app = makeApp({ ...BASE_CONFIG, onStkSuccess })
    await req(app, 'POST', '/mpesa/stk/callback', successPayload)
    await new Promise((r) => setTimeout(r, 10))
    expect(onStkSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ checkoutRequestId: 'chk-1' }),
    )
  })

  it('returns accepted even for empty body', async () => {
    const { status } = await req(makeApp(), 'POST', '/mpesa/stk/callback', { Body: {} })
    expect(status).toBe(200)
  })
})

// ─── C2B Register ─────────────────────────────────────────────────────────────

describe('POST /mpesa/c2b/register', () => {
  it('returns 200 on success', async () => {
    vi.mocked(mockMpesaInstance.registerC2BUrls).mockResolvedValue({ ResponseCode: '0' } as never)
    const { status, body } = await req(makeApp(), 'POST', '/mpesa/c2b/register', {
      shortCode: '600123',
      confirmationUrl: 'https://a.com',
      validationUrl: 'https://b.com',
    })
    expect(status).toBe(200)
    expect(body.ok).toBe(true)
  })

  it('returns 400 when shortCode missing', async () => {
    const { status } = await req(makeApp(), 'POST', '/mpesa/c2b/register', {
      confirmationUrl: 'https://a.com',
      validationUrl: 'https://b.com',
    })
    expect(status).toBe(400)
  })
})

// ─── C2B Validation ───────────────────────────────────────────────────────────

describe('POST /mpesa/c2b/validation', () => {
  it('returns Daraja accept response when no hook configured', async () => {
    const { status, body } = await req(makeApp(), 'POST', '/mpesa/c2b/validation', {})
    expect(status).toBe(200)
    expect(body.ResultCode).toBe('0')
  })

  it('returns hook result when onC2BValidation is configured', async () => {
    const app = makeApp({
      ...BASE_CONFIG,
      onC2BValidation: async () => ({ ResultCode: '1', ResultDesc: 'Rejected' }),
    })
    const { body } = await req(app, 'POST', '/mpesa/c2b/validation', {})
    expect(body.ResultCode).toBe('1')
  })

  it('returns 403 when guard fails', async () => {
    vi.mocked(guardWebhookRequest).mockResolvedValue(false)
    const { status } = await req(makeApp(), 'POST', '/mpesa/c2b/validation', {})
    expect(status).toBe(403)
  })
})

// ─── Balance ─────────────────────────────────────────────────────────────────

describe('POST /mpesa/balance/query', () => {
  it('returns 200 on success', async () => {
    vi.mocked(mockMpesaInstance.accountBalance).mockResolvedValue({} as never)
    const { status } = await req(makeApp(), 'POST', '/mpesa/balance/query', {
      partyA: '600123',
      identifierType: '4',
    })
    expect(status).toBe(200)
  })
})

describe('POST /mpesa/balance/result', () => {
  it('returns daraja accepted and runs guard', async () => {
    const { status, body } = await req(makeApp(), 'POST', '/mpesa/balance/result', {
      Result: { ResultCode: 0 },
    })
    expect(status).toBe(200)
    expect(body.ResultCode).toBe(0)
    expect(guardWebhookRequest).toHaveBeenCalled()
  })
})

// ─── QR Generate ─────────────────────────────────────────────────────────────

describe('POST /mpesa/qr/generate', () => {
  it('returns 200 on success', async () => {
    vi.mocked(mockMpesaInstance.generateDynamicQR).mockResolvedValue({ QRCode: 'data' } as never)
    const { status } = await req(makeApp(), 'POST', '/mpesa/qr/generate', {
      MerchantName: 'Test',
      RefNo: 'INV001',
      Amount: 100,
      TrxCode: 'PB',
      CPI: '174379',
    })
    expect(status).toBe(200)
  })
})

// ─── Reversal ─────────────────────────────────────────────────────────────────

describe('POST /mpesa/reversal/request', () => {
  it('returns 200 on success', async () => {
    vi.mocked(mockMpesaInstance.reverseTransaction).mockResolvedValue({} as never)
    const { status } = await req(makeApp(), 'POST', '/mpesa/reversal/request', {
      transactionId: 'TX1',
      receiverParty: '600123',
      amount: 100,
    })
    expect(status).toBe(200)
  })

  it('returns 400 when transactionId missing', async () => {
    const { status } = await req(makeApp(), 'POST', '/mpesa/reversal/request', {
      receiverParty: '600123',
      amount: 100,
    })
    expect(status).toBe(400)
  })

  it('returns 400 when amount is 0', async () => {
    const { status } = await req(makeApp(), 'POST', '/mpesa/reversal/request', {
      transactionId: 'TX1',
      receiverParty: '600123',
      amount: 0,
    })
    expect(status).toBe(400)
  })
})

// ─── Tax Remit ────────────────────────────────────────────────────────────────

describe('POST /mpesa/tax/remit', () => {
  it('returns 200 on success', async () => {
    vi.mocked(mockMpesaInstance.remitTax).mockResolvedValue({} as never)
    const { status } = await req(makeApp(), 'POST', '/mpesa/tax/remit', {
      amount: 1000,
      accountReference: 'PRN123',
    })
    expect(status).toBe(200)
  })

  it('returns 400 when accountReference missing', async () => {
    const { status } = await req(makeApp(), 'POST', '/mpesa/tax/remit', { amount: 1000 })
    expect(status).toBe(400)
  })
})

// ─── B2B Checkout ─────────────────────────────────────────────────────────────

describe('POST /mpesa/b2b/checkout', () => {
  const validPayload = {
    primaryShortCode: '600111',
    receiverShortCode: '600222',
    amount: 500,
    paymentRef: 'PAY-001',
    partnerName: 'Partner Ltd',
    callbackUrl: 'https://example.com/b2b',
  }

  it('returns 200 on success', async () => {
    vi.mocked(mockMpesaInstance.b2bExpressCheckout).mockResolvedValue({} as never)
    const { status } = await req(makeApp(), 'POST', '/mpesa/b2b/checkout', validPayload)
    expect(status).toBe(200)
  })

  it('returns 400 when primaryShortCode missing', async () => {
    const { primaryShortCode: _, ...rest } = validPayload
    const { status } = await req(makeApp(), 'POST', '/mpesa/b2b/checkout', rest)
    expect(status).toBe(400)
  })
})

// ─── B2C Payment ─────────────────────────────────────────────────────────────

describe('POST /mpesa/b2c/payment', () => {
  it('returns 200 on success', async () => {
    vi.mocked(mockMpesaInstance.b2cPayment).mockResolvedValue({} as never)
    const { status } = await req(makeApp(), 'POST', '/mpesa/b2c/payment', {
      commandId: 'BusinessPayToBulk',
      amount: 200,
      partyB: '254712345678',
      accountReference: 'TOPUP-1',
    })
    expect(status).toBe(200)
  })

  it('returns 400 when commandId is wrong', async () => {
    const { status } = await req(makeApp(), 'POST', '/mpesa/b2c/payment', {
      commandId: 'SalaryPayment',
      amount: 200,
      partyB: '254712345678',
      accountReference: 'TOPUP-1',
    })
    expect(status).toBe(400)
  })
})

// ─── Bills ────────────────────────────────────────────────────────────────────

describe('Bills endpoints', () => {
  it('POST /mpesa/bills/optin returns 200', async () => {
    vi.mocked(mockMpesaInstance.billManagerOptIn).mockResolvedValue({} as never)
    const { status } = await req(makeApp(), 'POST', '/mpesa/bills/optin', {})
    expect(status).toBe(200)
  })

  it('PATCH /mpesa/bills/optin returns 200', async () => {
    vi.mocked(mockMpesaInstance.updateOptIn).mockResolvedValue({} as never)
    const { status } = await req(makeApp(), 'PATCH', '/mpesa/bills/optin', {})
    expect(status).toBe(200)
  })

  it('POST /mpesa/bills/invoice returns 200', async () => {
    vi.mocked(mockMpesaInstance.sendInvoice).mockResolvedValue({} as never)
    const { status } = await req(makeApp(), 'POST', '/mpesa/bills/invoice', {})
    expect(status).toBe(200)
  })

  it('DELETE /mpesa/bills/invoice returns 200', async () => {
    vi.mocked(mockMpesaInstance.cancelInvoice).mockResolvedValue({} as never)
    const { status } = await req(makeApp(), 'DELETE', '/mpesa/bills/invoice', {})
    expect(status).toBe(200)
  })

  it('POST /mpesa/bills/invoice/bulk returns 200', async () => {
    vi.mocked(mockMpesaInstance.sendBulkInvoices).mockResolvedValue({} as never)
    const { status } = await req(makeApp(), 'POST', '/mpesa/bills/invoice/bulk', {})
    expect(status).toBe(200)
  })

  it('DELETE /mpesa/bills/invoice/bulk returns 200', async () => {
    vi.mocked(mockMpesaInstance.cancelBulkInvoices).mockResolvedValue({} as never)
    const { status } = await req(makeApp(), 'DELETE', '/mpesa/bills/invoice/bulk', {})
    expect(status).toBe(200)
  })

  it('POST /mpesa/bills/reconcile returns 200', async () => {
    vi.mocked(mockMpesaInstance.reconcilePayment).mockResolvedValue({} as never)
    const { status } = await req(makeApp(), 'POST', '/mpesa/bills/reconcile', {})
    expect(status).toBe(200)
  })
})

// ─── Route prefix ─────────────────────────────────────────────────────────────

describe('routePrefix', () => {
  it('mounts routes under the given prefix', async () => {
    const app = makeApp({ ...BASE_CONFIG, routePrefix: '/v1' })
    const { status, body } = await req(app, 'GET', '/v1/mpesa/health')
    expect(status).toBe(200)
    expect(body.ok).toBe(true)
  })

  it('original path returns 404 when prefix set', async () => {
    const app = makeApp({ ...BASE_CONFIG, routePrefix: '/v1' })
    const { status } = await req(app, 'GET', '/mpesa/health')
    expect(status).toBe(404)
  })
})

// ─── Response shape: API vs Daraja ────────────────────────────────────────────

describe('response shape contract', () => {
  it('API route wraps result in { ok: true, data }', async () => {
    vi.mocked(mockMpesaInstance.stkPush).mockResolvedValue({ CheckoutRequestID: 'x' } as never)
    const { body } = await req(makeApp(), 'POST', '/mpesa/stk/push', {
      amount: 100,
      phoneNumber: '0712345678',
    })
    expect(body).toHaveProperty('ok', true)
    expect(body).toHaveProperty('data')
    expect(body.data).toHaveProperty('CheckoutRequestID')
  })

  it('Daraja webhook response is NOT wrapped in { ok, data }', async () => {
    const { body } = await req(makeApp(), 'POST', '/mpesa/stk/callback', { Body: {} })
    expect(body).toHaveProperty('ResultCode')
    expect(body.ok).toBeUndefined()
  })

  it('error response has { ok: false, error, message }', async () => {
    const { body, status } = await req(makeApp(), 'POST', '/mpesa/stk/push', {
      phoneNumber: '0712345678',
    })
    expect(status).toBe(400)
    expect(body.ok).toBe(false)
    expect(typeof body.error).toBe('string')
    expect(typeof body.message).toBe('string')
  })
})

// ─── Webhook guard across all webhook endpoints ───────────────────────────────

describe('webhook guard enforcement on all webhook routes', () => {
  const webhookPaths = [
    '/mpesa/stk/callback',
    '/mpesa/c2b/validation',
    '/mpesa/c2b/confirmation',
    '/mpesa/balance/result',
    '/mpesa/reversal/result',
    '/mpesa/tx-status/result',
    '/mpesa/tax/result',
    '/mpesa/b2b/callback',
    '/mpesa/b2c/result',
    '/mpesa/b2c/disburse/result',
  ]

  for (const path of webhookPaths) {
    it(`${path} returns 403 when guard fails`, async () => {
      vi.mocked(guardWebhookRequest).mockResolvedValue(false)
      const { status, body } = await req(makeApp(), 'POST', path, {})
      expect(status).toBe(403)
      expect(body.error).toBe('AUTH_FAILED')
    })
  }
})
