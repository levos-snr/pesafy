/**
 * Tests for src/adapters/shared/handlers.ts
 *
 * Strategy:
 *  - Mock the Mpesa class methods at module level
 *  - Mock guardWebhookRequest to control webhook auth
 *  - Build a minimal HandlerContext helper
 *  - Test every handler for happy-path, validation errors, and webhook guard
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createRouteHandlers } from './handlers'
import { PesafyError } from '../../utils/errors'
import { REVERSAL_RESULT_SUCCESS } from '../../../tests/helpers/daraja-fixtures'
import type { HandlerContext, MpesaAdapterConfig } from './types'

// ─── Mocks ────────────────────────────────────────────────────────────────────

vi.mock('../webhook-guard', () => ({
  guardWebhookRequest: vi.fn().mockResolvedValue(true),
}))

import { guardWebhookRequest } from '../webhook-guard'

// Build a mock Mpesa instance with all required methods stubbed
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

// ─── Config & context helpers ─────────────────────────────────────────────────

const BASE_CONFIG: MpesaAdapterConfig = {
  consumerKey: 'key',
  consumerSecret: 'secret',
  environment: 'sandbox',
  callbackUrl: 'https://example.com/callback',
  resultUrl: 'https://example.com/result',
  queueTimeoutUrl: 'https://example.com/timeout',
}

function ctx(body: unknown, ip = '196.201.214.200'): HandlerContext {
  return {
    body,
    rawBody: JSON.stringify(body),
    requestIP: ip,
    getHeader: () => undefined,
  }
}

// ─── Test setup ───────────────────────────────────────────────────────────────

let handlers: ReturnType<typeof createRouteHandlers>

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(guardWebhookRequest).mockResolvedValue(true)
  handlers = createRouteHandlers(mockMpesa, BASE_CONFIG)
})

afterEach(() => {
  vi.restoreAllMocks()
})

// ─── health ───────────────────────────────────────────────────────────────────

describe('health', () => {
  it('returns ok:true with environment and ts', async () => {
    const result = await handlers['health'](ctx({}))
    expect(result.type).toBe('api')
    expect((result.body as Record<string, unknown>).ok).toBe(true)
    expect((result.body as Record<string, unknown>).environment).toBe('sandbox')
    expect(typeof (result.body as Record<string, unknown>).ts).toBe('string')
  })
})

// ─── stk.push ─────────────────────────────────────────────────────────────────

describe('stk.push', () => {
  it('calls mpesa.stkPush and returns result', async () => {
    const mockResult = { CheckoutRequestID: 'req-1', ResponseCode: '0' }
    vi.mocked(mockMpesa.stkPush).mockResolvedValue(mockResult as never)

    const result = await handlers['stk.push'](ctx({ amount: 100, phoneNumber: '0712345678' }))

    expect(mockMpesa.stkPush).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 100, phoneNumber: '0712345678' }),
    )
    expect(result.type).toBe('api')
    expect(result.body).toBe(mockResult)
  })

  it('throws VALIDATION_ERROR when amount is missing', async () => {
    await expect(handlers['stk.push'](ctx({ phoneNumber: '0712345678' }))).rejects.toThrow(
      PesafyError,
    )
  })

  it('throws VALIDATION_ERROR when amount is 0', async () => {
    await expect(
      handlers['stk.push'](ctx({ amount: 0, phoneNumber: '0712345678' })),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })

  it('throws VALIDATION_ERROR when phoneNumber is missing', async () => {
    await expect(handlers['stk.push'](ctx({ amount: 50 }))).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
  })

  it('passes optional transactionType and partyB when provided', async () => {
    vi.mocked(mockMpesa.stkPush).mockResolvedValue({} as never)
    await handlers['stk.push'](
      ctx({
        amount: 100,
        phoneNumber: '0712345678',
        transactionType: 'CustomerBuyGoodsOnline',
        partyB: '123456',
      }),
    )
    expect(mockMpesa.stkPush).toHaveBeenCalledWith(
      expect.objectContaining({ transactionType: 'CustomerBuyGoodsOnline', partyB: '123456' }),
    )
  })

  it('generates a default accountReference when not provided', async () => {
    vi.mocked(mockMpesa.stkPush).mockResolvedValue({} as never)
    await handlers['stk.push'](ctx({ amount: 100, phoneNumber: '0712345678' }))
    expect(mockMpesa.stkPush).toHaveBeenCalledWith(
      expect.objectContaining({ accountReference: expect.stringMatching(/^REF-/) }),
    )
  })
})

// ─── stk.query ────────────────────────────────────────────────────────────────

describe('stk.query', () => {
  it('calls mpesa.stkQuery and returns result', async () => {
    vi.mocked(mockMpesa.stkQuery).mockResolvedValue({ ResultCode: '0' } as never)
    const result = await handlers['stk.query'](ctx({ checkoutRequestId: 'chk-1' }))
    expect(result.type).toBe('api')
    expect(mockMpesa.stkQuery).toHaveBeenCalledWith({ checkoutRequestId: 'chk-1' })
  })

  it('throws when checkoutRequestId is missing', async () => {
    await expect(handlers['stk.query'](ctx({}))).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
  })
})

// ─── stk.callback ─────────────────────────────────────────────────────────────

describe('stk.callback', () => {
  const successWebhook = {
    Body: {
      stkCallback: {
        CheckoutRequestID: 'chk-1',
        MerchantRequestID: 'mrch-1',
        ResultCode: 0,
        ResultDesc: 'Success',
        CallbackMetadata: {
          Item: [
            { Name: 'Amount', Value: 100 },
            { Name: 'MpesaReceiptNumber', Value: 'NLJ7RT61SV' },
            { Name: 'PhoneNumber', Value: 254712345678 },
          ],
        },
      },
    },
  }

  const failureWebhook = {
    Body: {
      stkCallback: {
        CheckoutRequestID: 'chk-1',
        MerchantRequestID: 'mrch-1',
        ResultCode: 1032,
        ResultDesc: 'Cancelled by user',
      },
    },
  }

  it('runs webhook guard', async () => {
    await handlers['stk.callback'](ctx(successWebhook))
    expect(guardWebhookRequest).toHaveBeenCalled()
  })

  it('returns daraja accepted on success callback', async () => {
    const result = await handlers['stk.callback'](ctx(successWebhook))
    expect(result.type).toBe('daraja')
    expect((result.body as Record<string, unknown>).ResultCode).toBe(0)
  })

  it('fires onStkSuccess hook when callback succeeds', async () => {
    const onStkSuccess = vi.fn().mockResolvedValue(undefined)
    handlers = createRouteHandlers(mockMpesa, { ...BASE_CONFIG, onStkSuccess })
    await handlers['stk.callback'](ctx(successWebhook))
    await new Promise((r) => setTimeout(r, 10))
    expect(onStkSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ checkoutRequestId: 'chk-1' }),
    )
  })

  it('fires onStkFailure hook on failure callback', async () => {
    const onStkFailure = vi.fn().mockResolvedValue(undefined)
    handlers = createRouteHandlers(mockMpesa, { ...BASE_CONFIG, onStkFailure })
    await handlers['stk.callback'](ctx(failureWebhook))
    await new Promise((r) => setTimeout(r, 10))
    expect(onStkFailure).toHaveBeenCalledWith(
      expect.objectContaining({ resultCode: 1032, checkoutRequestId: 'chk-1' }),
    )
  })

  it('returns accepted even with empty body', async () => {
    const result = await handlers['stk.callback'](ctx({ Body: {} }))
    expect(result.type).toBe('daraja')
  })

  it('throws AUTH_FAILED when webhook guard rejects', async () => {
    vi.mocked(guardWebhookRequest).mockResolvedValue(false)
    await expect(handlers['stk.callback'](ctx(successWebhook))).rejects.toMatchObject({
      code: 'AUTH_FAILED',
    })
  })
})

// ─── c2b.register ─────────────────────────────────────────────────────────────

describe('c2b.register', () => {
  it('calls registerC2BUrls and returns result', async () => {
    vi.mocked(mockMpesa.registerC2BUrls).mockResolvedValue({ ResponseCode: '0' } as never)
    const result = await handlers['c2b.register'](
      ctx({
        shortCode: '600123',
        confirmationUrl: 'https://example.com/confirm',
        validationUrl: 'https://example.com/validate',
      }),
    )
    expect(result.type).toBe('api')
  })

  it('throws when shortCode is missing and not in config', async () => {
    await expect(
      handlers['c2b.register'](
        ctx({ confirmationUrl: 'https://a.com', validationUrl: 'https://b.com' }),
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })

  it('uses config shortCode as fallback', async () => {
    vi.mocked(mockMpesa.registerC2BUrls).mockResolvedValue({} as never)
    handlers = createRouteHandlers(mockMpesa, {
      ...BASE_CONFIG,
      c2b: {
        shortCode: '600999',
        confirmationUrl: 'https://example.com/c',
        validationUrl: 'https://example.com/v',
      },
    })
    const result = await handlers['c2b.register'](ctx({}))
    expect(result.type).toBe('api')
  })
})

// ─── c2b.simulate ─────────────────────────────────────────────────────────────

describe('c2b.simulate', () => {
  it('calls simulateC2B and returns result', async () => {
    vi.mocked(mockMpesa.simulateC2B).mockResolvedValue({} as never)
    const result = await handlers['c2b.simulate'](
      ctx({ commandId: 'CustomerPayBillOnline', amount: 100, msisdn: '254712345678' }),
    )
    expect(result.type).toBe('api')
    expect(mockMpesa.simulateC2B).toHaveBeenCalled()
  })

  it('throws VALIDATION_ERROR when commandId is missing', async () => {
    await expect(
      handlers['c2b.simulate'](ctx({ amount: 100, msisdn: '254712345678' })),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })

  it('throws VALIDATION_ERROR when amount <= 0', async () => {
    await expect(
      handlers['c2b.simulate'](
        ctx({ commandId: 'CustomerPayBillOnline', amount: -1, msisdn: '254712345678' }),
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })
})

// ─── c2b.validation ───────────────────────────────────────────────────────────

describe('c2b.validation', () => {
  it('runs webhook guard', async () => {
    await handlers['c2b.validation'](ctx({}))
    expect(guardWebhookRequest).toHaveBeenCalled()
  })

  it('returns acceptC2BValidation when no hook provided', async () => {
    const result = await handlers['c2b.validation'](ctx({}))
    expect(result.type).toBe('daraja')
    expect((result.body as Record<string, unknown>).ResultCode).toBe('0')
  })

  it('uses result of onC2BValidation hook', async () => {
    const onC2BValidation = vi.fn().mockResolvedValue({ ResultCode: '1', ResultDesc: 'Rejected' })
    handlers = createRouteHandlers(mockMpesa, { ...BASE_CONFIG, onC2BValidation })
    const result = await handlers['c2b.validation'](ctx({ TransID: 'TX1' }))
    expect((result.body as Record<string, unknown>).ResultCode).toBe('1')
  })
})

// ─── c2b.confirmation ─────────────────────────────────────────────────────────

describe('c2b.confirmation', () => {
  const payload = {
    TransID: 'TX123',
    TransAmount: '1500',
    BillRefNumber: 'ACCOUNT1',
  }

  it('runs webhook guard', async () => {
    await handlers['c2b.confirmation'](ctx(payload))
    expect(guardWebhookRequest).toHaveBeenCalled()
  })

  it('returns success', async () => {
    const result = await handlers['c2b.confirmation'](ctx(payload))
    expect(result.type).toBe('daraja')
  })

  it('fires onC2BConfirmation hook', async () => {
    const onC2BConfirmation = vi.fn().mockResolvedValue(undefined)
    handlers = createRouteHandlers(mockMpesa, { ...BASE_CONFIG, onC2BConfirmation })
    await handlers['c2b.confirmation'](ctx(payload))
    await new Promise((r) => setTimeout(r, 10))
    expect(onC2BConfirmation).toHaveBeenCalledWith(expect.objectContaining({ TransID: 'TX123' }))
  })
})

// ─── balance.query ────────────────────────────────────────────────────────────

describe('balance.query', () => {
  it('calls accountBalance and returns result', async () => {
    vi.mocked(mockMpesa.accountBalance).mockResolvedValue({ Result: {} } as never)
    const result = await handlers['balance.query'](ctx({ partyA: '600123', identifierType: '4' }))
    expect(result.type).toBe('api')
    expect(mockMpesa.accountBalance).toHaveBeenCalled()
  })

  it('uses config balance.shortCode as partyA fallback', async () => {
    vi.mocked(mockMpesa.accountBalance).mockResolvedValue({} as never)
    handlers = createRouteHandlers(mockMpesa, {
      ...BASE_CONFIG,
      balance: { shortCode: '600987' },
    })
    await handlers['balance.query'](ctx({}))
    expect(mockMpesa.accountBalance).toHaveBeenCalledWith(
      expect.objectContaining({ partyA: '600987' }),
    )
  })
})

// ─── balance.result ───────────────────────────────────────────────────────────

describe('balance.result', () => {
  it('runs webhook guard', async () => {
    await handlers['balance.result'](ctx({ Result: { ResultCode: 0 } }))
    expect(guardWebhookRequest).toHaveBeenCalled()
  })

  it('fires onAccountBalanceResult hook', async () => {
    const onAccountBalanceResult = vi.fn().mockResolvedValue(undefined)
    handlers = createRouteHandlers(mockMpesa, { ...BASE_CONFIG, onAccountBalanceResult })
    const body = { Result: { ResultCode: 0 } }
    await handlers['balance.result'](ctx(body))
    await new Promise((r) => setTimeout(r, 10))
    expect(onAccountBalanceResult).toHaveBeenCalled()
  })

  it('returns daraja accepted', async () => {
    const result = await handlers['balance.result'](ctx({ Result: { ResultCode: 0 } }))
    expect(result.type).toBe('daraja')
  })
})

// ─── qr.generate ──────────────────────────────────────────────────────────────

describe('qr.generate', () => {
  it('calls generateDynamicQR and returns result', async () => {
    vi.mocked(mockMpesa.generateDynamicQR).mockResolvedValue({ QRCode: 'data' } as never)
    const payload = {
      MerchantName: 'Test',
      RefNo: 'INV001',
      Amount: 100,
      TrxCode: 'PB',
      CPI: '174379',
    }
    const result = await handlers['qr.generate'](ctx(payload))
    expect(result.type).toBe('api')
    expect(mockMpesa.generateDynamicQR).toHaveBeenCalledWith(payload)
  })
})

// ─── reversal.request ────────────────────────────────────────────────────────

describe('reversal.request', () => {
  it('calls reverseTransaction and returns result', async () => {
    vi.mocked(mockMpesa.reverseTransaction).mockResolvedValue({} as never)
    const result = await handlers['reversal.request'](
      ctx({ transactionId: 'TX1', receiverParty: '600123', amount: 100 }),
    )
    expect(result.type).toBe('api')
  })

  it('throws when transactionId is missing', async () => {
    await expect(
      handlers['reversal.request'](ctx({ receiverParty: '600123', amount: 100 })),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })

  it('throws when receiverParty is missing', async () => {
    await expect(
      handlers['reversal.request'](ctx({ transactionId: 'TX1', amount: 100 })),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })

  it('throws when amount <= 0', async () => {
    await expect(
      handlers['reversal.request'](
        ctx({ transactionId: 'TX1', receiverParty: '600123', amount: 0 }),
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })
})

// ─── reversal.result ─────────────────────────────────────────────────────────

describe('reversal.result', () => {
  it('runs webhook guard', async () => {
    await handlers['reversal.result'](ctx({ Result: { ResultCode: 0 } }))
    expect(guardWebhookRequest).toHaveBeenCalled()
  })

  it('fires onReversalResult when body is a reversal result', async () => {
    const onReversalResult = vi.fn().mockResolvedValue(undefined)
    handlers = createRouteHandlers(mockMpesa, { ...BASE_CONFIG, onReversalResult })
    await handlers['reversal.result'](ctx(REVERSAL_RESULT_SUCCESS))
    await new Promise((r) => setTimeout(r, 10))
    expect(onReversalResult).toHaveBeenCalled()
  })
})

// ─── txStatus.query ───────────────────────────────────────────────────────────

describe('txStatus.query', () => {
  it('calls transactionStatus and returns result', async () => {
    vi.mocked(mockMpesa.transactionStatus).mockResolvedValue({} as never)
    const result = await handlers['txStatus.query'](ctx({ partyA: '600123', identifierType: '4' }))
    expect(result.type).toBe('api')
  })
})

// ─── tax.remit ────────────────────────────────────────────────────────────────

describe('tax.remit', () => {
  it('calls remitTax and returns result', async () => {
    vi.mocked(mockMpesa.remitTax).mockResolvedValue({} as never)
    const result = await handlers['tax.remit'](ctx({ amount: 500, accountReference: 'PRN123456' }))
    expect(result.type).toBe('api')
  })

  it('throws when amount <= 0', async () => {
    await expect(
      handlers['tax.remit'](ctx({ amount: 0, accountReference: 'PRN123' })),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })

  it('throws when accountReference is missing', async () => {
    await expect(handlers['tax.remit'](ctx({ amount: 500 }))).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
  })
})

// ─── b2b.checkout ────────────────────────────────────────────────────────────

describe('b2b.checkout', () => {
  const validBody = {
    primaryShortCode: '600111',
    receiverShortCode: '600222',
    amount: 1000,
    paymentRef: 'PAY-001',
    partnerName: 'Partner Ltd',
    callbackUrl: 'https://example.com/b2b',
  }

  it('calls b2bExpressCheckout and returns result', async () => {
    vi.mocked(mockMpesa.b2bExpressCheckout).mockResolvedValue({} as never)
    const result = await handlers['b2b.checkout'](ctx(validBody))
    expect(result.type).toBe('api')
  })

  it('throws when primaryShortCode is missing', async () => {
    const { primaryShortCode: _, ...rest } = validBody
    await expect(handlers['b2b.checkout'](ctx(rest))).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
  })

  it('throws when amount <= 0', async () => {
    await expect(handlers['b2b.checkout'](ctx({ ...validBody, amount: 0 }))).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
  })

  it('throws when paymentRef is missing', async () => {
    const { paymentRef: _, ...rest } = validBody
    await expect(handlers['b2b.checkout'](ctx(rest))).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
  })

  it('throws when neither body nor config has receiverShortCode', async () => {
    const { receiverShortCode: _, ...rest } = validBody
    await expect(handlers['b2b.checkout'](ctx(rest))).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
  })

  it('uses config b2b.callbackUrl as fallback', async () => {
    vi.mocked(mockMpesa.b2bExpressCheckout).mockResolvedValue({} as never)
    handlers = createRouteHandlers(mockMpesa, {
      ...BASE_CONFIG,
      b2b: { callbackUrl: 'https://fallback.com/b2b', receiverShortCode: '600222' },
    })
    const { callbackUrl: _, ...rest } = validBody
    const result = await handlers['b2b.checkout'](ctx(rest))
    expect(result.type).toBe('api')
  })

  it('throws when callbackUrl is missing from body and config', async () => {
    const { callbackUrl: _, ...rest } = validBody
    await expect(handlers['b2b.checkout'](ctx(rest))).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      message: expect.stringContaining('callbackUrl'),
    })
  })
})

// ─── b2b.callback ────────────────────────────────────────────────────────────

describe('b2b.callback', () => {
  it('runs webhook guard', async () => {
    await handlers['b2b.callback'](ctx({}))
    expect(guardWebhookRequest).toHaveBeenCalled()
  })

  it('returns accepted when body is not a recognised B2B callback', async () => {
    const result = await handlers['b2b.callback'](ctx({ unexpected: true }))
    expect(result.type).toBe('daraja')
  })
})

// ─── b2c.payment ─────────────────────────────────────────────────────────────

describe('b2c.payment', () => {
  const validBody = {
    commandId: 'BusinessPayToBulk',
    amount: 200,
    partyB: '254712345678',
    accountReference: 'TOPUP-1',
  }

  it('calls b2cPayment and returns result', async () => {
    vi.mocked(mockMpesa.b2cPayment).mockResolvedValue({} as never)
    const result = await handlers['b2c.payment'](ctx(validBody))
    expect(result.type).toBe('api')
  })

  it('throws when commandId is wrong', async () => {
    await expect(
      handlers['b2c.payment'](ctx({ ...validBody, commandId: 'SalaryPayment' })),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })

  it('throws when partyB is missing', async () => {
    const { partyB: _, ...rest } = validBody
    await expect(handlers['b2c.payment'](ctx(rest))).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
  })

  it('throws when amount <= 0', async () => {
    await expect(handlers['b2c.payment'](ctx({ ...validBody, amount: 0 }))).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      message: expect.stringContaining('amount'),
    })
  })
})

// ─── b2c.disburse.result ──────────────────────────────────────────────────────

describe('b2c.disburse.result', () => {
  it('logs failure when disbursement result is not successful', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const body = {
      Result: {
        ResultType: 0,
        ResultCode: 1,
        ResultDesc: 'Failed',
        OriginatorConversationID: 'o1',
        ConversationID: 'c1',
        TransactionID: 'tx1',
      },
    }
    await handlers['b2c.disburse.result'](ctx(body))
    expect(warn).toHaveBeenCalledWith('[pesafy] B2C disbursement failed:', 'Failed')
    warn.mockRestore()
  })
})

// ─── b2c.result ───────────────────────────────────────────────────────────────

describe('b2c.result', () => {
  it('runs webhook guard', async () => {
    await handlers['b2c.result'](ctx({ Result: { ResultCode: 0 } }))
    expect(guardWebhookRequest).toHaveBeenCalled()
  })

  it('returns daraja accepted', async () => {
    const result = await handlers['b2c.result'](ctx({ Result: { ResultCode: 0 } }))
    expect(result.type).toBe('daraja')
  })
})

// ─── b2c.disburse ─────────────────────────────────────────────────────────────

describe('b2c.disburse', () => {
  it('calls b2cDisbursement and returns result', async () => {
    vi.mocked(mockMpesa.b2cDisbursement).mockResolvedValue({} as never)
    const result = await handlers['b2c.disburse'](
      ctx({
        originatorConversationId: 'conv-1',
        commandId: 'SalaryPayment',
        amount: 1000,
        partyA: '600123',
        partyB: '254712345678',
        remarks: 'Salary',
      }),
    )
    expect(result.type).toBe('api')
  })
})

// ─── bills handlers ───────────────────────────────────────────────────────────

describe('bills handlers', () => {
  it('bills.optin calls billManagerOptIn', async () => {
    vi.mocked(mockMpesa.billManagerOptIn).mockResolvedValue({} as never)
    const result = await handlers['bills.optin'](ctx({ shortCode: '600123' }))
    expect(result.type).toBe('api')
    expect(mockMpesa.billManagerOptIn).toHaveBeenCalled()
  })

  it('bills.optin.patch calls updateOptIn', async () => {
    vi.mocked(mockMpesa.updateOptIn).mockResolvedValue({} as never)
    const result = await handlers['bills.optin.patch'](ctx({ shortCode: '600123' }))
    expect(result.type).toBe('api')
    expect(mockMpesa.updateOptIn).toHaveBeenCalled()
  })

  it('bills.invoice calls sendInvoice', async () => {
    vi.mocked(mockMpesa.sendInvoice).mockResolvedValue({} as never)
    const result = await handlers['bills.invoice'](ctx({ externalReference: 'INV-1' }))
    expect(result.type).toBe('api')
  })

  it('bills.invoice.delete calls cancelInvoice', async () => {
    vi.mocked(mockMpesa.cancelInvoice).mockResolvedValue({} as never)
    const result = await handlers['bills.invoice.delete'](ctx({ externalReference: 'INV-1' }))
    expect(result.type).toBe('api')
  })

  it('bills.invoice.bulk calls sendBulkInvoices', async () => {
    vi.mocked(mockMpesa.sendBulkInvoices).mockResolvedValue({} as never)
    const result = await handlers['bills.invoice.bulk'](ctx({ invoices: [] }))
    expect(result.type).toBe('api')
  })

  it('bills.invoice.bulk.delete calls cancelBulkInvoices', async () => {
    vi.mocked(mockMpesa.cancelBulkInvoices).mockResolvedValue({} as never)
    const result = await handlers['bills.invoice.bulk.delete'](ctx({ externalReferences: [] }))
    expect(result.type).toBe('api')
  })

  it('bills.reconcile calls reconcilePayment', async () => {
    vi.mocked(mockMpesa.reconcilePayment).mockResolvedValue({} as never)
    const result = await handlers['bills.reconcile'](ctx({}))
    expect(result.type).toBe('api')
  })
})

// ─── Webhook guard enforcement ─────────────────────────────────────────────────

describe('webhook guard enforcement across all webhook handlers', () => {
  const webhookHandlers = [
    'stk.callback',
    'c2b.validation',
    'c2b.confirmation',
    'balance.result',
    'reversal.result',
    'txStatus.result',
    'tax.result',
    'b2b.callback',
    'b2c.result',
    'b2c.disburse.result',
  ] as const

  for (const id of webhookHandlers) {
    it(`${id} throws AUTH_FAILED when guard returns false`, async () => {
      vi.mocked(guardWebhookRequest).mockResolvedValue(false)
      await expect(handlers[id](ctx({}))).rejects.toMatchObject({ code: 'AUTH_FAILED' })
    })
  }
})
