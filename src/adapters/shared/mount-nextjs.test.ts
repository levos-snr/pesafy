/**
 * Tests for src/adapters/shared/mount-nextjs.ts
 *
 * Strategy:
 *  - Mock Mpesa constructor — both createMpesaHandlersFromDispatch and
 *    createDispatchHandler create their own instances
 *  - Mock guardWebhookRequest
 *  - Build real Web API Request objects (available globally in Vitest / Node 18+)
 *  - Test createDispatchHandler (low-level) and createMpesaHandlersFromDispatch (high-level)
 *  - Verify routing, method enforcement, response shapes, prefix, and daraja passthrough
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  createDispatchHandler,
  createMpesaHandlersFromDispatch,
  NEXTJS_ROUTE_PATHS,
} from './mount-nextjs'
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

/** Build a Web API Request for the given path. */
function makeRequest(
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Request {
  const url = `https://app.example.com${path}`
  const init: RequestInit = {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
  }
  if (body !== undefined) init.body = JSON.stringify(body)
  return new Request(url, init)
}

async function dispatch(
  config: MpesaAdapterConfig,
  method: string,
  path: string,
  body?: unknown,
): Promise<{ status: number; body: unknown }> {
  const mpesa = new Mpesa(config)
  const handler = createDispatchHandler(mpesa, config)
  const res = await handler(makeRequest(method, path, body))
  return { status: res.status, body: await res.json() }
}

// Re-apply the Mpesa mock implementation every time so that vi.clearAllMocks()
// (which only clears call tracking, not implementations) does not interact
// with any stale state from other lifecycle hooks in sibling test files.
beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(Mpesa).mockImplementation(function MpesaMock() {
    return mockMpesaInstance
  })
  vi.mocked(guardWebhookRequest).mockResolvedValue(true)
})

// ─── NEXTJS_ROUTE_PATHS ───────────────────────────────────────────────────────

describe('NEXTJS_ROUTE_PATHS', () => {
  it('is a non-empty array', () => {
    expect(Array.isArray(NEXTJS_ROUTE_PATHS)).toBe(true)
    expect(NEXTJS_ROUTE_PATHS.length).toBeGreaterThan(0)
  })

  it('includes /mpesa/health', () => {
    expect(NEXTJS_ROUTE_PATHS).toContain('/mpesa/health')
  })

  it('includes /mpesa/stk/push', () => {
    expect(NEXTJS_ROUTE_PATHS).toContain('/mpesa/stk/push')
  })
})

// ─── createMpesaHandlersFromDispatch surface ──────────────────────────────────

describe('createMpesaHandlersFromDispatch', () => {
  it('returns an object with POST, GET, PATCH, DELETE handlers', () => {
    const handlers = createMpesaHandlersFromDispatch(BASE_CONFIG)
    expect(typeof handlers.POST).toBe('function')
    expect(typeof handlers.GET).toBe('function')
    expect(typeof handlers.PATCH).toBe('function')
    expect(typeof handlers.DELETE).toBe('function')
  })

  it('each handler is a function that returns a Promise<Response>', async () => {
    const handlers = createMpesaHandlersFromDispatch(BASE_CONFIG)
    const res = await handlers.GET(makeRequest('GET', '/mpesa/health'))
    expect(res).toBeInstanceOf(Response)
  })

  it('all four methods share the same dispatch logic (health works on GET)', async () => {
    const handlers = createMpesaHandlersFromDispatch(BASE_CONFIG)
    const res = await handlers.GET(makeRequest('GET', '/mpesa/health'))
    const body = await res.json()
    expect(body.ok).toBe(true)
  })
})

// ─── createDispatchHandler: routing ──────────────────────────────────────────

describe('createDispatchHandler routing', () => {
  it('returns 404 for unknown paths', async () => {
    const { status, body } = await dispatch(BASE_CONFIG, 'GET', '/mpesa/unknown')
    expect(status).toBe(404)
    expect((body as Record<string, unknown>).error).toBe('NOT_FOUND')
  })

  it('returns 405 for wrong HTTP method on a known route', async () => {
    // /mpesa/stk/push is POST-only
    const { status, body } = await dispatch(BASE_CONFIG, 'GET', '/mpesa/stk/push')
    expect(status).toBe(405)
    expect((body as Record<string, unknown>).error).toBe('METHOD_NOT_ALLOWED')
  })

  it('404 body includes the unmatched path', async () => {
    const { body } = await dispatch(BASE_CONFIG, 'POST', '/mpesa/no-such-route')
    expect((body as Record<string, unknown>).message).toContain('/mpesa/no-such-route')
  })

  it('405 body includes the method', async () => {
    const { body } = await dispatch(BASE_CONFIG, 'DELETE', '/mpesa/stk/push')
    expect((body as Record<string, unknown>).message).toContain('DELETE')
  })
})

// ─── Health ───────────────────────────────────────────────────────────────────

describe('GET /mpesa/health', () => {
  it('returns 200 with ok, environment, ts', async () => {
    const { status, body } = await dispatch(BASE_CONFIG, 'GET', '/mpesa/health')
    const b = body as Record<string, unknown>
    expect(status).toBe(200)
    expect(b.ok).toBe(true)
    expect(b.environment).toBe('sandbox')
    expect(typeof b.ts).toBe('string')
  })
})

// ─── STK Push ────────────────────────────────────────────────────────────────

describe('POST /mpesa/stk/push', () => {
  it('returns 200 with ok:true and data', async () => {
    vi.mocked(mockMpesaInstance.stkPush).mockResolvedValue({ CheckoutRequestID: 'chk-1' } as never)
    const { status, body } = await dispatch(BASE_CONFIG, 'POST', '/mpesa/stk/push', {
      amount: 100,
      phoneNumber: '0712345678',
    })
    const b = body as Record<string, unknown>
    expect(status).toBe(200)
    expect(b.ok).toBe(true)
    expect((b.data as Record<string, unknown>).CheckoutRequestID).toBe('chk-1')
  })

  it('returns 400 VALIDATION_ERROR when amount missing', async () => {
    const { status, body } = await dispatch(BASE_CONFIG, 'POST', '/mpesa/stk/push', {
      phoneNumber: '0712345678',
    })
    const b = body as Record<string, unknown>
    expect(status).toBe(400)
    expect(b.ok).toBe(false)
    expect(b.error).toBe('VALIDATION_ERROR')
  })

  it('returns 400 when phoneNumber missing', async () => {
    const { status } = await dispatch(BASE_CONFIG, 'POST', '/mpesa/stk/push', { amount: 100 })
    expect(status).toBe(400)
  })

  it('returns 500 on unexpected error', async () => {
    vi.mocked(mockMpesaInstance.stkPush).mockRejectedValue(new Error('crash'))
    const { status, body } = await dispatch(BASE_CONFIG, 'POST', '/mpesa/stk/push', {
      amount: 100,
      phoneNumber: '0712345678',
    })
    expect(status).toBe(500)
    expect((body as Record<string, unknown>).error).toBe('INTERNAL_ERROR')
  })
})

// ─── STK Query ────────────────────────────────────────────────────────────────

describe('POST /mpesa/stk/query', () => {
  it('returns 200 on success', async () => {
    vi.mocked(mockMpesaInstance.stkQuery).mockResolvedValue({ ResultCode: '0' } as never)
    const { status } = await dispatch(BASE_CONFIG, 'POST', '/mpesa/stk/query', {
      checkoutRequestId: 'chk-1',
    })
    expect(status).toBe(200)
  })

  it('returns 400 when checkoutRequestId missing', async () => {
    const { status } = await dispatch(BASE_CONFIG, 'POST', '/mpesa/stk/query', {})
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

  it('returns Daraja response (ResultCode, no ok wrapper)', async () => {
    const { status, body } = await dispatch(
      BASE_CONFIG,
      'POST',
      '/mpesa/stk/callback',
      successPayload,
    )
    const b = body as Record<string, unknown>
    expect(status).toBe(200)
    expect(b.ResultCode).toBe(0)
    expect(b.ok).toBeUndefined()
  })

  it('returns 403 when webhook guard fails', async () => {
    vi.mocked(guardWebhookRequest).mockResolvedValue(false)
    const { status, body } = await dispatch(
      BASE_CONFIG,
      'POST',
      '/mpesa/stk/callback',
      successPayload,
    )
    expect(status).toBe(403)
    expect((body as Record<string, unknown>).error).toBe('AUTH_FAILED')
  })

  it('rawBody is captured and passed to guardWebhookRequest', async () => {
    await dispatch(BASE_CONFIG, 'POST', '/mpesa/stk/callback', successPayload)
    expect(guardWebhookRequest).toHaveBeenCalledWith(
      expect.any(String), // requestIP
      expect.any(String), // rawBody
      expect.any(Function), // getHeader
      expect.objectContaining({}), // config
    )
  })
})

// ─── C2B Validation ───────────────────────────────────────────────────────────

describe('POST /mpesa/c2b/validation', () => {
  it('returns Daraja accept when no hook', async () => {
    const { status, body } = await dispatch(BASE_CONFIG, 'POST', '/mpesa/c2b/validation', {})
    expect(status).toBe(200)
    expect((body as Record<string, unknown>).ResultCode).toBe('0')
  })

  it('returns hook result when onC2BValidation configured', async () => {
    const config: MpesaAdapterConfig = {
      ...BASE_CONFIG,
      onC2BValidation: async () => ({ ResultCode: '1', ResultDesc: 'Reject' }),
    }
    const { body } = await dispatch(config, 'POST', '/mpesa/c2b/validation', {})
    expect((body as Record<string, unknown>).ResultCode).toBe('1')
  })
})

// ─── C2B Confirmation ─────────────────────────────────────────────────────────

describe('POST /mpesa/c2b/confirmation', () => {
  it('returns Daraja success', async () => {
    const { status, body } = await dispatch(BASE_CONFIG, 'POST', '/mpesa/c2b/confirmation', {
      TransID: 'TX1',
      TransAmount: '500',
    })
    expect(status).toBe(200)
    expect((body as Record<string, unknown>).ResultCode).toBe(0)
  })
})

// ─── Balance ─────────────────────────────────────────────────────────────────

describe('POST /mpesa/balance/query', () => {
  it('returns 200 on success', async () => {
    vi.mocked(mockMpesaInstance.accountBalance).mockResolvedValue({} as never)
    const { status } = await dispatch(BASE_CONFIG, 'POST', '/mpesa/balance/query', {
      partyA: '600123',
      identifierType: '4',
    })
    expect(status).toBe(200)
  })
})

// ─── Reversal ─────────────────────────────────────────────────────────────────

describe('POST /mpesa/reversal/request', () => {
  it('returns 200 on success', async () => {
    vi.mocked(mockMpesaInstance.reverseTransaction).mockResolvedValue({} as never)
    const { status } = await dispatch(BASE_CONFIG, 'POST', '/mpesa/reversal/request', {
      transactionId: 'TX1',
      receiverParty: '600123',
      amount: 500,
    })
    expect(status).toBe(200)
  })

  it('returns 400 when transactionId missing', async () => {
    const { status } = await dispatch(BASE_CONFIG, 'POST', '/mpesa/reversal/request', {
      receiverParty: '600123',
      amount: 500,
    })
    expect(status).toBe(400)
  })
})

// ─── Tax Remit ────────────────────────────────────────────────────────────────

describe('POST /mpesa/tax/remit', () => {
  it('returns 200 on success', async () => {
    vi.mocked(mockMpesaInstance.remitTax).mockResolvedValue({} as never)
    const { status } = await dispatch(BASE_CONFIG, 'POST', '/mpesa/tax/remit', {
      amount: 1000,
      accountReference: 'PRN123',
    })
    expect(status).toBe(200)
  })
})

// ─── B2B Checkout ─────────────────────────────────────────────────────────────

describe('POST /mpesa/b2b/checkout', () => {
  it('returns 200 on success', async () => {
    vi.mocked(mockMpesaInstance.b2bExpressCheckout).mockResolvedValue({} as never)
    const { status } = await dispatch(BASE_CONFIG, 'POST', '/mpesa/b2b/checkout', {
      primaryShortCode: '600111',
      receiverShortCode: '600222',
      amount: 500,
      paymentRef: 'PAY-001',
      partnerName: 'Acme',
      callbackUrl: 'https://example.com/b2b',
    })
    expect(status).toBe(200)
  })
})

// ─── B2C Payment ─────────────────────────────────────────────────────────────

describe('POST /mpesa/b2c/payment', () => {
  it('returns 200 on success', async () => {
    vi.mocked(mockMpesaInstance.b2cPayment).mockResolvedValue({} as never)
    const { status } = await dispatch(BASE_CONFIG, 'POST', '/mpesa/b2c/payment', {
      commandId: 'BusinessPayToBulk',
      amount: 200,
      partyB: '254712345678',
      accountReference: 'TOPUP-1',
    })
    expect(status).toBe(200)
  })
})

// ─── Bills endpoints ─────────────────────────────────────────────────────────

describe('Bills endpoints', () => {
  it('POST /mpesa/bills/optin returns 200', async () => {
    vi.mocked(mockMpesaInstance.billManagerOptIn).mockResolvedValue({} as never)
    const { status } = await dispatch(BASE_CONFIG, 'POST', '/mpesa/bills/optin', {})
    expect(status).toBe(200)
  })

  it('PATCH /mpesa/bills/optin returns 200', async () => {
    vi.mocked(mockMpesaInstance.updateOptIn).mockResolvedValue({} as never)
    const { status } = await dispatch(BASE_CONFIG, 'PATCH', '/mpesa/bills/optin', {})
    expect(status).toBe(200)
  })

  it('POST /mpesa/bills/invoice returns 200', async () => {
    vi.mocked(mockMpesaInstance.sendInvoice).mockResolvedValue({} as never)
    const { status } = await dispatch(BASE_CONFIG, 'POST', '/mpesa/bills/invoice', {})
    expect(status).toBe(200)
  })

  it('DELETE /mpesa/bills/invoice returns 200', async () => {
    vi.mocked(mockMpesaInstance.cancelInvoice).mockResolvedValue({} as never)
    const { status } = await dispatch(BASE_CONFIG, 'DELETE', '/mpesa/bills/invoice', {})
    expect(status).toBe(200)
  })

  it('POST /mpesa/bills/invoice/bulk returns 200', async () => {
    vi.mocked(mockMpesaInstance.sendBulkInvoices).mockResolvedValue({} as never)
    const { status } = await dispatch(BASE_CONFIG, 'POST', '/mpesa/bills/invoice/bulk', {})
    expect(status).toBe(200)
  })

  it('DELETE /mpesa/bills/invoice/bulk returns 200', async () => {
    vi.mocked(mockMpesaInstance.cancelBulkInvoices).mockResolvedValue({} as never)
    const { status } = await dispatch(BASE_CONFIG, 'DELETE', '/mpesa/bills/invoice/bulk', {})
    expect(status).toBe(200)
  })

  it('POST /mpesa/bills/reconcile returns 200', async () => {
    vi.mocked(mockMpesaInstance.reconcilePayment).mockResolvedValue({} as never)
    const { status } = await dispatch(BASE_CONFIG, 'POST', '/mpesa/bills/reconcile', {})
    expect(status).toBe(200)
  })
})

// ─── Response Content-Type ────────────────────────────────────────────────────

describe('Response headers', () => {
  it('all responses set Content-Type: application/json', async () => {
    const mpesa = new Mpesa(BASE_CONFIG)
    const handler = createDispatchHandler(mpesa, BASE_CONFIG)
    const res = await handler(makeRequest('GET', '/mpesa/health'))
    expect(res.headers.get('content-type')).toContain('application/json')
  })
})

// ─── Webhook guard across all webhook endpoints ───────────────────────────────

describe('webhook guard on all inbound webhook paths', () => {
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
    it(`${path} returns 403 AUTH_FAILED when guard rejects`, async () => {
      vi.mocked(guardWebhookRequest).mockResolvedValue(false)
      const { status, body } = await dispatch(BASE_CONFIG, 'POST', path, {})
      expect(status).toBe(403)
      expect((body as Record<string, unknown>).error).toBe('AUTH_FAILED')
    })
  }
})

// ─── URL path stripping ───────────────────────────────────────────────────────

describe('URL path stripping', () => {
  it('strips path prefix when URL contains /mpesa/ segment', async () => {
    // The implementation strips everything before /mpesa/ using the regex
    const mpesa = new Mpesa(BASE_CONFIG)
    const handler = createDispatchHandler(mpesa, BASE_CONFIG)
    // Simulate a Next.js URL with an arbitrary prefix before /mpesa/
    const req = new Request('https://app.example.com/api/v1/mpesa/health', { method: 'GET' })
    const res = await handler(req)
    const body = await res.json()
    expect(res.status).toBe(200)
    expect(body.ok).toBe(true)
  })

  it('handles root-mounted /mpesa/ path without prefix', async () => {
    const { status, body } = await dispatch(BASE_CONFIG, 'GET', '/mpesa/health')
    expect(status).toBe(200)
    expect((body as Record<string, unknown>).ok).toBe(true)
  })
})
