import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createRouteHandlers } from '../../src/adapters/shared/handlers'
import { ROUTE_DEFINITIONS } from '../../src/adapters/shared/route-definitions'
import { Mpesa } from '../../src/mpesa'
import { PesafyError } from '../../src/utils/errors'
import { STK_CALLBACK_SUCCESS } from '../helpers/daraja-fixtures'
import { adapterTestConfig } from '../helpers/mpesa-config'

vi.mock('../../src/utils/http', () => ({
  httpRequest: vi.fn(),
  withDarajaHttp: <T>(opts: T) => opts,
}))

vi.mock('../../src/mpesa/webhooks/signature-verifier', () => ({
  verifyWebhookIP: vi.fn(() => true),
  verifyWebhook: vi.fn(async () => ({ valid: true, ipValid: true, hmacValid: true, errors: [] })),
}))

const ctx = (body: unknown, rawBody?: string) => ({
  body,
  ...(rawBody !== undefined ? { rawBody } : {}),
  requestIP: '127.0.0.1',
  getHeader: () => undefined,
})

const B2C_SUCCESS = {
  Result: {
    ResultType: '0',
    ResultCode: '0',
    ResultDesc: 'ok',
    OriginatorConversationID: 'o1',
    ConversationID: 'c1',
    TransactionID: 'tx1',
    ResultParameters: { ResultParameter: [{ Key: 'Amount', Value: '10' }] },
  },
}

const REVERSAL_SUCCESS = {
  Result: {
    ResultType: 0,
    ResultCode: 0,
    ResultDesc: 'ok',
    OriginatorConversationID: 'o1',
    ConversationID: 'c1',
    TransactionID: 'tx1',
    ResultParameters: { ResultParameter: [{ Key: 'Amount', Value: 1 }] },
  },
}

const TX_STATUS_SUCCESS = {
  Result: {
    ResultType: 0,
    ResultCode: 0,
    ResultDesc: 'ok',
    OriginatorConversationID: 'o1',
    ConversationID: 'c1',
    TransactionID: 'tx1',
    ResultParameters: { ResultParameter: [] },
  },
}

const TAX_SUCCESS = {
  Result: {
    ResultType: 0,
    ResultCode: 0,
    ResultDesc: 'ok',
    OriginatorConversationID: 'o1',
    ConversationID: 'c1',
    TransactionID: 'tx1',
    ResultParameters: { ResultParameter: [] },
  },
}

const B2B_CALLBACK = {
  resultCode: '0',
  resultDesc: 'success',
  requestId: 'REQ1',
  transactionId: 'TX1',
  amount: '100',
  status: 'SUCCESS',
}

const B2C_DISBURSE_SUCCESS = {
  Result: {
    ResultType: 0,
    ResultCode: 0,
    ResultDesc: 'ok',
    OriginatorConversationID: 'o1',
    ConversationID: 'c1',
    TransactionID: 'tx1',
    ResultParameters: { ResultParameter: [] },
  },
}

describe('shared adapter handlers', () => {
  const config = adapterTestConfig()
  let mpesa: Mpesa
  let handlers: ReturnType<typeof createRouteHandlers>

  beforeEach(() => {
    mpesa = new Mpesa(config)
    handlers = createRouteHandlers(mpesa, config)
    vi.spyOn(mpesa, 'stkPush').mockResolvedValue({
      MerchantRequestID: 'm',
      CheckoutRequestID: 'c',
      ResponseCode: '0',
      ResponseDescription: 'ok',
      CustomerMessage: 'ok',
    })
    vi.spyOn(mpesa, 'stkQuery').mockResolvedValue({
      ResponseCode: '0',
      ResponseDescription: 'ok',
      MerchantRequestID: 'm',
      CheckoutRequestID: 'c',
      ResultCode: '0',
      ResultDesc: 'ok',
    })
    vi.spyOn(mpesa, 'registerC2BUrls').mockResolvedValue({
      OriginatorCoversationID: 'o',
      ResponseCode: '0',
      ResponseDescription: 'ok',
    } as never)
    vi.spyOn(mpesa, 'simulateC2B').mockResolvedValue({
      ResponseCode: '0',
      ResponseDescription: 'ok',
    } as never)
    vi.spyOn(mpesa, 'accountBalance').mockResolvedValue({
      OriginatorConversationID: 'o',
      ConversationID: 'c',
      ResponseCode: '0',
      ResponseDescription: 'ok',
    } as never)
    vi.spyOn(mpesa, 'generateDynamicQR').mockResolvedValue({ QRCode: 'qr' } as never)
    vi.spyOn(mpesa, 'reverseTransaction').mockResolvedValue({
      OriginatorConversationID: 'o',
      ConversationID: 'c',
      ResponseCode: '0',
      ResponseDescription: 'ok',
    } as never)
    vi.spyOn(mpesa, 'transactionStatus').mockResolvedValue({
      OriginatorConversationID: 'o',
      ConversationID: 'c',
      ResponseCode: '0',
      ResponseDescription: 'ok',
    } as never)
    vi.spyOn(mpesa, 'remitTax').mockResolvedValue({
      OriginatorConversationID: 'o',
      ConversationID: 'c',
      ResponseCode: '0',
      ResponseDescription: 'ok',
    } as never)
    vi.spyOn(mpesa, 'b2bExpressCheckout').mockResolvedValue({
      ResponseCode: '0',
      ResponseDescription: 'ok',
      CheckoutRequestID: 'c',
    } as never)
    vi.spyOn(mpesa, 'b2cPayment').mockResolvedValue({
      OriginatorConversationID: 'o',
      ConversationID: 'c',
      ResponseCode: '0',
      ResponseDescription: 'ok',
    } as never)
    vi.spyOn(mpesa, 'b2cDisbursement').mockResolvedValue({
      OriginatorConversationID: 'o',
      ConversationID: 'c',
      ResponseCode: '0',
      ResponseDescription: 'ok',
    } as never)
    vi.spyOn(mpesa, 'billManagerOptIn').mockResolvedValue({ ResponseCode: '0' } as never)
    vi.spyOn(mpesa, 'updateOptIn').mockResolvedValue({ ResponseCode: '0' } as never)
    vi.spyOn(mpesa, 'sendInvoice').mockResolvedValue({ ResponseCode: '0' } as never)
    vi.spyOn(mpesa, 'cancelInvoice').mockResolvedValue({ ResponseCode: '0' } as never)
    vi.spyOn(mpesa, 'sendBulkInvoices').mockResolvedValue({ ResponseCode: '0' } as never)
    vi.spyOn(mpesa, 'cancelBulkInvoices').mockResolvedValue({ ResponseCode: '0' } as never)
    vi.spyOn(mpesa, 'reconcilePayment').mockResolvedValue({ ResponseCode: '0' } as never)
  })

  it('exposes a handler for every route id', () => {
    for (const route of ROUTE_DEFINITIONS) {
      expect(handlers[route.id]).toBeTypeOf('function')
    }
  })

  it('stk.push rejects missing amount', async () => {
    await expect(handlers['stk.push'](ctx({ phoneNumber: '254712345678' }))).rejects.toBeInstanceOf(
      PesafyError,
    )
  })

  it('stk.push calls mpesa.stkPush when valid', async () => {
    const result = await handlers['stk.push'](
      ctx({ amount: 100, phoneNumber: '254712345678', accountReference: 'INV-1' }),
    )
    expect(result.type).toBe('api')
    expect(mpesa.stkPush).toHaveBeenCalled()
  })

  it('stk.query requires checkoutRequestId', async () => {
    await expect(handlers['stk.query'](ctx({}))).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
  })

  it('stk.callback records failure path', async () => {
    const onFailure = vi.fn()
    const h = createRouteHandlers(mpesa, { ...config, onStkFailure: onFailure })
    const failureWebhook = {
      Body: {
        stkCallback: {
          MerchantRequestID: 'm',
          CheckoutRequestID: 'c',
          ResultCode: 1,
          ResultDesc: 'Failed',
        },
      },
    }
    await h['stk.callback'](ctx(failureWebhook, JSON.stringify(failureWebhook)))
    expect(onFailure).toHaveBeenCalled()
  })

  it('stk.callback accepts success webhook', async () => {
    const onSuccess = vi.fn()
    const h = createRouteHandlers(mpesa, { ...config, onStkSuccess: onSuccess })
    const result = await h['stk.callback'](
      ctx(STK_CALLBACK_SUCCESS, JSON.stringify(STK_CALLBACK_SUCCESS)),
    )
    expect(result.type).toBe('daraja')
    expect(onSuccess).toHaveBeenCalled()
  })

  it('c2b.register validates urls', async () => {
    await expect(handlers['c2b.register'](ctx({ shortCode: '600000' }))).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
  })

  it('c2b.register succeeds with full body', async () => {
    const result = await handlers['c2b.register'](
      ctx({
        shortCode: '600000',
        confirmationUrl: 'https://example.com/c',
        validationUrl: 'https://example.com/v',
      }),
    )
    expect(result.type).toBe('api')
  })

  it('c2b.simulate validates msisdn', async () => {
    await expect(
      handlers['c2b.simulate'](ctx({ commandId: 'CustomerPayBillOnline', amount: 10 })),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })

  it('c2b.validation returns accept response by default', async () => {
    const result = await handlers['c2b.validation'](
      ctx({ TransID: 'TX1', TransAmount: '100' }, '{}'),
    )
    expect(result.body).toMatchObject({ ResultCode: '0', ResultDesc: 'Accepted' })
  })

  it('c2b.confirmation fires hook', async () => {
    const hook = vi.fn()
    const h = createRouteHandlers(mpesa, { ...config, onC2BConfirmation: hook })
    await h['c2b.confirmation'](ctx({ TransID: 'T', TransAmount: '1', BillRefNumber: 'R' }))
    expect(hook).toHaveBeenCalled()
  })

  it('balance.query uses config urls', async () => {
    const result = await handlers['balance.query'](ctx({ partyA: '600000' }))
    expect(result.type).toBe('api')
  })

  it('balance.result logs failure when payload invalid', async () => {
    await handlers['balance.result'](ctx({ Result: { ResultCode: 1 } }))
  })

  it('balance.result handles success payload', async () => {
    const hook = vi.fn()
    const h = createRouteHandlers(mpesa, { ...config, onAccountBalanceResult: hook })
    const payload = {
      Result: {
        ResultType: 0,
        ResultCode: 0,
        ResultDesc: 'ok',
        OriginatorConversationID: 'o',
        ConversationID: 'c',
        TransactionID: 't',
        ResultParameters: {
          ResultParameter: [{ Key: 'AccountBalance', Value: 'Working Account|KES|100|100|0|0' }],
        },
      },
    }
    await h['balance.result'](ctx(payload))
    expect(hook).toHaveBeenCalled()
  })

  it('reversal.request validates transactionId', async () => {
    await expect(
      handlers['reversal.request'](ctx({ receiverParty: '600000', amount: 10 })),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })

  it('reversal.request succeeds with valid body', async () => {
    const result = await handlers['reversal.request'](
      ctx({ transactionId: 'TX', receiverParty: '600000', amount: 1 }),
    )
    expect(result.type).toBe('api')
  })

  it('reversal.result handles success', async () => {
    const hook = vi.fn()
    const h = createRouteHandlers(mpesa, { ...config, onReversalResult: hook })
    await h['reversal.result'](ctx(REVERSAL_SUCCESS))
    expect(hook).toHaveBeenCalled()
  })

  it('txStatus.query calls mpesa', async () => {
    const result = await handlers['txStatus.query'](
      ctx({ partyA: '600000', identifierType: '4', transactionId: 'TX' }),
    )
    expect(result.type).toBe('api')
  })

  it('txStatus.result handles success', async () => {
    const hook = vi.fn()
    const h = createRouteHandlers(mpesa, { ...config, onTxStatusResult: hook })
    await h['txStatus.result'](ctx(TX_STATUS_SUCCESS))
    expect(hook).toHaveBeenCalled()
  })

  it('tax.remit validates accountReference', async () => {
    await expect(handlers['tax.remit'](ctx({ amount: 10 }))).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
  })

  it('tax.remit succeeds', async () => {
    const result = await handlers['tax.remit'](ctx({ amount: 10, accountReference: 'PRN' }))
    expect(result.type).toBe('api')
  })

  it('tax.result handles success', async () => {
    const hook = vi.fn()
    const h = createRouteHandlers(mpesa, { ...config, onTaxResult: hook })
    await h['tax.result'](ctx(TAX_SUCCESS))
    expect(hook).toHaveBeenCalled()
  })

  it('b2b.checkout validates receiverShortCode', async () => {
    await expect(
      handlers['b2b.checkout'](
        ctx({
          primaryShortCode: '600000',
          amount: 10,
          paymentRef: 'R',
          partnerName: 'P',
          callbackUrl: 'https://example.com/cb',
        }),
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })

  it('b2b.checkout succeeds with b2b config', async () => {
    const cfg = {
      ...config,
      b2b: { receiverShortCode: '600001', callbackUrl: 'https://example.com/b2b' },
    }
    const h = createRouteHandlers(mpesa, cfg)
    const result = await h['b2b.checkout'](
      ctx({
        primaryShortCode: '600000',
        amount: 10,
        paymentRef: 'R',
        partnerName: 'P',
      }),
    )
    expect(result.type).toBe('api')
  })

  it('b2b.callback handles success payload', async () => {
    const hook = vi.fn()
    const h = createRouteHandlers(mpesa, { ...config, onB2BCheckoutCallback: hook })
    await h['b2b.callback'](ctx(B2B_CALLBACK))
    expect(hook).toHaveBeenCalled()
  })

  it('b2c.payment validates commandId', async () => {
    await expect(
      handlers['b2c.payment'](
        ctx({ commandId: 'Wrong', amount: 10, partyB: '2547', accountReference: 'A' }),
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })

  it('b2c.payment succeeds', async () => {
    const result = await handlers['b2c.payment'](
      ctx({
        commandId: 'BusinessPayToBulk',
        amount: 10,
        partyB: '254712345678',
        accountReference: 'REF',
      }),
    )
    expect(result.type).toBe('api')
  })

  it('b2c.result handles success', async () => {
    const hook = vi.fn()
    const h = createRouteHandlers(mpesa, { ...config, onB2CResult: hook })
    await h['b2c.result'](ctx(B2C_SUCCESS))
    expect(hook).toHaveBeenCalled()
  })

  it('b2c.result handles failure branch', async () => {
    const hook = vi.fn()
    const h = createRouteHandlers(mpesa, { ...config, onB2CResult: hook })
    await h['b2c.result'](ctx({ Result: { ...B2C_SUCCESS.Result, ResultCode: 2001 } }))
    expect(hook).toHaveBeenCalled()
  })

  it('b2b.callback ignores unknown payload', async () => {
    const result = await handlers['b2b.callback'](ctx({ foo: 'bar' }))
    expect(result.type).toBe('daraja')
  })

  it('b2c.disburse calls mpesa', async () => {
    const result = await handlers['b2c.disburse'](
      ctx({
        originatorConversationId: 'o1',
        commandId: 'BusinessPayment',
        amount: 10,
        partyA: '600000',
        partyB: '254712345678',
        remarks: 'pay',
      }),
    )
    expect(result.type).toBe('api')
  })

  it('b2c.disburse.result handles success', async () => {
    const hook = vi.fn()
    const h = createRouteHandlers(mpesa, { ...config, onB2CDisbursementResult: hook })
    await h['b2c.disburse.result'](ctx(B2C_DISBURSE_SUCCESS))
    expect(hook).toHaveBeenCalled()
  })

  it('bills routes delegate to mpesa', async () => {
    expect((await handlers['bills.optin'](ctx({}))).type).toBe('api')
    expect((await handlers['bills.invoice'](ctx({}))).type).toBe('api')
    expect((await handlers['bills.reconcile'](ctx({}))).type).toBe('api')
  })

  it('health returns environment', async () => {
    const result = await handlers.health(ctx({}))
    expect(result.body).toMatchObject({ ok: true, environment: 'sandbox' })
  })

  it('stk.push passes optional transactionType and partyB', async () => {
    await handlers['stk.push'](
      ctx({
        amount: 50,
        phoneNumber: '254712345678',
        transactionType: 'CustomerBuyGoodsOnline',
        partyB: '12345',
      }),
    )
    expect(mpesa.stkPush).toHaveBeenCalledWith(
      expect.objectContaining({ transactionType: 'CustomerBuyGoodsOnline', partyB: '12345' }),
    )
  })

  it('c2b.simulate succeeds with full payload', async () => {
    const result = await handlers['c2b.simulate'](
      ctx({
        commandId: 'CustomerPayBillOnline',
        amount: 100,
        msisdn: '254712345678',
        billRefNumber: 'INV',
      }),
    )
    expect(result.type).toBe('api')
  })

  it('reversal.result handles failure branch', async () => {
    const hook = vi.fn()
    const h = createRouteHandlers(mpesa, { ...config, onReversalResult: hook })
    await h['reversal.result'](
      ctx({ Result: { ...REVERSAL_SUCCESS.Result, ResultCode: 'R000002' } }),
    )
    expect(hook).toHaveBeenCalled()
  })

  it('txStatus.result handles failure branch', async () => {
    const hook = vi.fn()
    const h = createRouteHandlers(mpesa, { ...config, onTxStatusResult: hook })
    await h['txStatus.result'](ctx({ Result: { ...TX_STATUS_SUCCESS.Result, ResultCode: 1 } }))
    expect(hook).toHaveBeenCalled()
  })

  it('tax.result handles failure branch', async () => {
    const hook = vi.fn()
    const h = createRouteHandlers(mpesa, { ...config, onTaxResult: hook })
    await h['tax.result'](ctx({ Result: { ...TAX_SUCCESS.Result, ResultCode: 1 } }))
    expect(hook).toHaveBeenCalled()
  })

  it('b2b.callback handles cancelled merchant payload', async () => {
    const hook = vi.fn()
    const h = createRouteHandlers(mpesa, { ...config, onB2BCheckoutCallback: hook })
    await h['b2b.callback'](
      ctx({
        resultCode: '4001',
        resultDesc: 'cancelled',
        requestId: 'REQ2',
        amount: '50',
      }),
    )
    expect(hook).toHaveBeenCalled()
  })

  it('balance.query passes remarks when provided', async () => {
    await handlers['balance.query'](ctx({ partyA: '600000', remarks: 'check' }))
    expect(mpesa.accountBalance).toHaveBeenCalledWith(expect.objectContaining({ remarks: 'check' }))
  })

  it('c2b.validation uses custom handler when provided', async () => {
    const h = createRouteHandlers(mpesa, {
      ...config,
      onC2BValidation: async () => ({ ResultCode: 'C2B00011', ResultDesc: 'Rejected' }),
    })
    const result = await h['c2b.validation'](ctx({ TransID: 'T' }, '{}'))
    expect(result.body).toMatchObject({ ResultDesc: 'Rejected' })
  })

  it('b2b.callback handles failed checkout code', async () => {
    const hook = vi.fn()
    const h = createRouteHandlers(mpesa, { ...config, onB2BCheckoutCallback: hook })
    await h['b2b.callback'](
      ctx({ resultCode: '99', resultDesc: 'failed', requestId: 'REQ3', amount: '10' }),
    )
    expect(hook).toHaveBeenCalled()
  })

  it('tax.remit passes optional partyB and remarks', async () => {
    await handlers['tax.remit'](
      ctx({ amount: 5, accountReference: 'PRN', partyB: '600000', remarks: 'tax' }),
    )
    expect(mpesa.remitTax).toHaveBeenCalledWith(
      expect.objectContaining({ partyB: '600000', remarks: 'tax' }),
    )
  })

  it('reversal.request passes remarks and occasion', async () => {
    await handlers['reversal.request'](
      ctx({
        transactionId: 'TX',
        receiverParty: '600000',
        amount: 1,
        remarks: 'rev',
        occasion: 'occ',
      }),
    )
    expect(mpesa.reverseTransaction).toHaveBeenCalledWith(
      expect.objectContaining({ remarks: 'rev', occasion: 'occ' }),
    )
  })

  it('b2c.disburse passes occasion when provided', async () => {
    await handlers['b2c.disburse'](
      ctx({
        originatorConversationId: 'o1',
        commandId: 'SalaryPayment',
        amount: 10,
        partyA: '600000',
        partyB: '254712345678',
        remarks: 'pay',
        occasion: 'bonus',
      }),
    )
    expect(mpesa.b2cDisbursement).toHaveBeenCalledWith(
      expect.objectContaining({ occasion: 'bonus' }),
    )
  })
})
