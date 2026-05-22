import { describe, expect, it } from 'vitest'
import { zodToPesafyError } from '../src/core/validation/zod-error'
import {
  AccountBalanceRequestSchema,
  DynamicQRRequestSchema,
  ReversalRequestSchema,
  TaxRemittanceRequestSchema,
  TransactionStatusRequestSchema,
} from '../src/schemas/async-apis'
import {
  B2BBuyGoodsRequestSchema,
  B2BExpressCheckoutRequestSchema,
  B2BPayBillRequestSchema,
} from '../src/schemas/b2b'
import { B2CRequestSchema, B2CDisbursementRequestSchema } from '../src/schemas/b2c'
import {
  BillManagerOptInRequestSchema,
  BillManagerSingleInvoiceRequestSchema,
} from '../src/schemas/bill-manager'
import { C2BRegisterUrlRequestSchema, C2BSimulateRequestSchema } from '../src/schemas/c2b'
import {
  StkPushRequestSchema,
  StkPushWebhookSchema,
  StkQueryRequestSchema,
} from '../src/schemas/stk-push'

function expectInvalid(
  schema: { safeParse: (d: unknown) => { success: boolean; error?: unknown } },
  data: unknown,
) {
  const result = schema.safeParse(data)
  expect(result.success).toBe(false)
  if (!result.success && 'error' in result) {
    const err = zodToPesafyError(result.error as import('zod').ZodError)
    expect(err.code).toBe('VALIDATION_ERROR')
  }
}

describe('Zod schemas', () => {
  it('StkPushRequestSchema rejects missing callbackUrl', () => {
    expectInvalid(StkPushRequestSchema, {
      amount: 100,
      phoneNumber: '254712345678',
      shortCode: '174379',
      passKey: 'key',
      accountReference: 'ref',
      transactionDesc: 'pay',
    })
  })

  it('StkPushRequestSchema accepts valid request', () => {
    const result = StkPushRequestSchema.safeParse({
      amount: 100,
      phoneNumber: '254712345678',
      shortCode: '174379',
      passKey: 'key',
      callbackUrl: 'https://example.com/cb',
      accountReference: 'ref',
      transactionDesc: 'pay',
    })
    expect(result.success).toBe(true)
  })

  it('StkQueryRequestSchema rejects missing passKey', () => {
    expectInvalid(StkQueryRequestSchema, {
      checkoutRequestId: 'ws_CO_123',
      shortCode: '174379',
    })
  })

  it('StkPushWebhookSchema parses callback shape', () => {
    const result = StkPushWebhookSchema.safeParse({
      Body: {
        stkCallback: {
          MerchantRequestID: 'm',
          CheckoutRequestID: 'c',
          ResultCode: 0,
          ResultDesc: 'OK',
        },
      },
    })
    expect(result.success).toBe(true)
  })

  it('C2BRegisterUrlRequestSchema rejects invalid responseType', () => {
    expectInvalid(C2BRegisterUrlRequestSchema, {
      shortCode: '600000',
      responseType: 'COMPLETED',
      confirmationUrl: 'https://example.com/confirm',
      validationUrl: 'https://example.com/validate',
    })
  })

  it('C2BSimulateRequestSchema rejects Paybill without billRefNumber', () => {
    expectInvalid(C2BSimulateRequestSchema, {
      shortCode: '600984',
      commandId: 'CustomerPayBillOnline',
      amount: 1,
      msisdn: '254708374149',
    })
  })

  it('B2CRequestSchema rejects wrong commandId', () => {
    expectInvalid(B2CRequestSchema, {
      commandId: 'SalaryPayment',
      amount: 100,
      partyA: '600000',
      partyB: '600001',
      accountReference: 'ref',
      resultUrl: 'https://example.com/result',
      queueTimeOutUrl: 'https://example.com/timeout',
    })
  })

  it('B2CDisbursementRequestSchema rejects missing resultUrl', () => {
    expectInvalid(B2CDisbursementRequestSchema, {
      commandId: 'BusinessPayment',
      amount: 100,
      partyA: '600000',
      partyB: '254712345678',
      remarks: 'pay',
      queueTimeOutUrl: 'https://example.com/timeout',
    })
  })

  it('B2BBuyGoodsRequestSchema rejects wrong commandId', () => {
    expectInvalid(B2BBuyGoodsRequestSchema, {
      commandId: 'BusinessPayBill',
      amount: 100,
      partyA: '600000',
      partyB: '000000',
      accountReference: 'ref',
      resultUrl: 'https://example.com/result',
      queueTimeOutUrl: 'https://example.com/timeout',
    })
  })

  it('B2BPayBillRequestSchema rejects missing accountReference', () => {
    expectInvalid(B2BPayBillRequestSchema, {
      commandId: 'BusinessPayBill',
      amount: 100,
      partyA: '600000',
      partyB: '000000',
      resultUrl: 'https://example.com/result',
      queueTimeOutUrl: 'https://example.com/timeout',
    })
  })

  it('B2BExpressCheckoutRequestSchema rejects invalid callbackUrl', () => {
    expectInvalid(B2BExpressCheckoutRequestSchema, {
      primaryShortCode: '123456',
      receiverShortCode: '654321',
      amount: 100,
      paymentRef: 'ref',
      callbackUrl: 'not-a-url',
      partnerName: 'Partner',
    })
  })

  it('TransactionStatusRequestSchema rejects missing reconciliation ids', () => {
    expectInvalid(TransactionStatusRequestSchema, {
      partyA: '600000',
      identifierType: '4',
      resultUrl: 'https://example.com/result',
      queueTimeOutUrl: 'https://example.com/timeout',
    })
  })

  it('AccountBalanceRequestSchema rejects invalid identifierType', () => {
    expectInvalid(AccountBalanceRequestSchema, {
      partyA: '600000',
      identifierType: '9',
      resultUrl: 'https://example.com/result',
      queueTimeOutUrl: 'https://example.com/timeout',
    })
  })

  it('ReversalRequestSchema rejects remarks that are too short', () => {
    expectInvalid(ReversalRequestSchema, {
      transactionId: 'PDU91HIVIT',
      receiverParty: '603021',
      amount: 100,
      resultUrl: 'https://example.com/result',
      queueTimeOutUrl: 'https://example.com/timeout',
      remarks: 'x',
    })
  })

  it('TaxRemittanceRequestSchema rejects non-positive amount', () => {
    expectInvalid(TaxRemittanceRequestSchema, {
      amount: 0,
      partyA: '888880',
      accountReference: '353353',
      resultUrl: 'https://example.com/result',
      queueTimeOutUrl: 'https://example.com/timeout',
    })
  })

  it('DynamicQRRequestSchema rejects invalid trxCode', () => {
    expectInvalid(DynamicQRRequestSchema, {
      merchantName: 'Test',
      refNo: 'INV-1',
      amount: 100,
      trxCode: 'XX',
      cpi: '373132',
    })
  })

  it('BillManagerOptInRequestSchema rejects invalid sendReminders', () => {
    expectInvalid(BillManagerOptInRequestSchema, {
      shortcode: '123456',
      email: 'test@example.com',
      officialContact: '0712345678',
      sendReminders: '2',
      callbackUrl: 'https://example.com/cb',
    })
  })

  it('BillManagerSingleInvoiceRequestSchema rejects zero amount', () => {
    expectInvalid(BillManagerSingleInvoiceRequestSchema, {
      externalReference: 'inv-1',
      billedFullName: 'John Doe',
      billedPhoneNumber: '254712345678',
      billedPeriod: 'August 2021',
      invoiceName: 'Fees',
      dueDate: '2021-09-01',
      accountReference: 'ACC-1',
      amount: 0,
    })
  })
})
