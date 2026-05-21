import { describe, expect, it } from 'vitest'
import { StkPushRequestSchema, StkPushWebhookSchema } from '../src/schemas/stk-push'
import { zodToPesafyError } from '../src/core/validation/zod-error'

describe('Zod schemas', () => {
  it('StkPushRequestSchema rejects missing callbackUrl', () => {
    const result = StkPushRequestSchema.safeParse({
      amount: 100,
      phoneNumber: '254712345678',
      shortCode: '174379',
      passKey: 'key',
      accountReference: 'ref',
      transactionDesc: 'pay',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      const err = zodToPesafyError(result.error)
      expect(err.code).toBe('VALIDATION_ERROR')
    }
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
})
