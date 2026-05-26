/**
 * Tests for src/adapters/shared/types.ts
 *
 * Because types.ts exports only TypeScript interfaces/types (zero runtime values),
 * tests here verify:
 *  1. Object literal conformance — valid shapes are accepted, key invariants hold
 *  2. Discriminated union exhaustion for HandlerResult
 *  3. Awaitable<T> resolves correctly at runtime for both T and Promise<T>
 *  4. Re-exported AdapterWebhookSecurityConfig surface
 *  5. MpesaAdapterConfig optional hook callbacks accept the right payload shapes
 *
 * We use expectTypeOf (Vitest built-in) for compile-time assertions and
 * plain runtime assertions to confirm object shapes compile and behave correctly.
 */

import { describe, it, expect, vi } from 'vitest'
import { expectTypeOf } from 'vitest'
import type {
  Awaitable,
  HandlerContext,
  HandlerResult,
  MpesaAdapterConfig,
  StkFailurePayload,
  StkSuccessPayload,
  AdapterWebhookSecurityConfig,
} from '../../src/adapters/shared/types'

// ─── StkSuccessPayload ────────────────────────────────────────────────────────

describe('StkSuccessPayload', () => {
  it('accepts a fully populated payload', () => {
    const payload: StkSuccessPayload = {
      receiptNumber: 'NLJ7RT61SV',
      amount: 100,
      phone: '254712345678',
      checkoutRequestId: 'ws_CO_1234',
      merchantRequestId: '12345-67890',
    }
    expect(payload.receiptNumber).toBe('NLJ7RT61SV')
    expect(payload.amount).toBe(100)
    expect(payload.phone).toBe('254712345678')
    expect(payload.checkoutRequestId).toBe('ws_CO_1234')
    expect(payload.merchantRequestId).toBe('12345-67890')
  })

  it('accepts null values for optional-result fields', () => {
    const payload: StkSuccessPayload = {
      receiptNumber: null,
      amount: null,
      phone: null,
      checkoutRequestId: 'ws_CO_1234',
      merchantRequestId: '12345-67890',
    }
    expect(payload.receiptNumber).toBeNull()
    expect(payload.amount).toBeNull()
    expect(payload.phone).toBeNull()
  })

  it('type: receiptNumber is string | null', () => {
    expectTypeOf<StkSuccessPayload['receiptNumber']>().toEqualTypeOf<string | null>()
  })

  it('type: amount is number | null', () => {
    expectTypeOf<StkSuccessPayload['amount']>().toEqualTypeOf<number | null>()
  })

  it('type: phone is string | null', () => {
    expectTypeOf<StkSuccessPayload['phone']>().toEqualTypeOf<string | null>()
  })

  it('type: checkoutRequestId is string', () => {
    expectTypeOf<StkSuccessPayload['checkoutRequestId']>().toEqualTypeOf<string>()
  })

  it('type: merchantRequestId is string', () => {
    expectTypeOf<StkSuccessPayload['merchantRequestId']>().toEqualTypeOf<string>()
  })
})

// ─── StkFailurePayload ────────────────────────────────────────────────────────

describe('StkFailurePayload', () => {
  it('accepts a valid failure payload', () => {
    const payload: StkFailurePayload = {
      resultCode: 1032,
      resultDesc: 'Request cancelled by user',
      checkoutRequestId: 'ws_CO_5678',
      merchantRequestId: '98765-43210',
    }
    expect(payload.resultCode).toBe(1032)
    expect(payload.resultDesc).toBe('Request cancelled by user')
  })

  it('type: resultCode is number', () => {
    expectTypeOf<StkFailurePayload['resultCode']>().toEqualTypeOf<number>()
  })

  it('type: resultDesc is string', () => {
    expectTypeOf<StkFailurePayload['resultDesc']>().toEqualTypeOf<string>()
  })
})

// ─── HandlerContext ───────────────────────────────────────────────────────────

describe('HandlerContext', () => {
  it('accepts a minimal context (no rawBody)', () => {
    const ctx: HandlerContext = {
      body: { amount: 100 },
      requestIP: '127.0.0.1',
      getHeader: (_name: string) => undefined,
    }
    expect(ctx.body).toEqual({ amount: 100 })
    expect(ctx.rawBody).toBeUndefined()
  })

  it('accepts context with rawBody', () => {
    const ctx: HandlerContext = {
      body: { amount: 100 },
      rawBody: '{"amount":100}',
      requestIP: '196.201.214.200',
      getHeader: (name: string) => (name === 'content-type' ? 'application/json' : undefined),
    }
    expect(ctx.rawBody).toBe('{"amount":100}')
  })

  it('getHeader returns the correct value', () => {
    const ctx: HandlerContext = {
      body: {},
      requestIP: '127.0.0.1',
      getHeader: (name) => (name === 'x-custom' ? 'my-value' : undefined),
    }
    expect(ctx.getHeader('x-custom')).toBe('my-value')
    expect(ctx.getHeader('other')).toBeUndefined()
  })

  it('body can be any unknown type', () => {
    const ctx: HandlerContext = {
      body: [1, 2, 3],
      requestIP: '127.0.0.1',
      getHeader: () => undefined,
    }
    expect(ctx.body).toEqual([1, 2, 3])
  })

  it('type: body is unknown', () => {
    expectTypeOf<HandlerContext['body']>().toEqualTypeOf<unknown>()
  })

  it('type: rawBody is string | undefined', () => {
    expectTypeOf<HandlerContext['rawBody']>().toEqualTypeOf<string | undefined>()
  })

  it('type: requestIP is string', () => {
    expectTypeOf<HandlerContext['requestIP']>().toEqualTypeOf<string>()
  })

  it('type: getHeader returns string | undefined', () => {
    expectTypeOf<HandlerContext['getHeader']>().toEqualTypeOf<
      (name: string) => string | undefined
    >()
  })
})

// ─── HandlerResult ────────────────────────────────────────────────────────────

describe('HandlerResult', () => {
  it('accepts api type', () => {
    const result: HandlerResult = { type: 'api', body: { ok: true } }
    expect(result.type).toBe('api')
  })

  it('accepts daraja type with ResultCode and ResultDesc', () => {
    const result: HandlerResult = {
      type: 'daraja',
      body: { ResultCode: 0, ResultDesc: 'Accepted' },
    }
    expect(result.type).toBe('daraja')
    expect((result.body as { ResultCode: number }).ResultCode).toBe(0)
  })

  it('daraja type accepts ThirdPartyTransID', () => {
    const result: HandlerResult = {
      type: 'daraja',
      body: { ResultCode: '0', ResultDesc: 'Success', ThirdPartyTransID: 'TX123' },
    }
    expect((result.body as { ThirdPartyTransID: string }).ThirdPartyTransID).toBe('TX123')
  })

  it('daraja ResultCode can be a number or string', () => {
    const withNumber: HandlerResult = {
      type: 'daraja',
      body: { ResultCode: 0, ResultDesc: 'OK' },
    }
    const withString: HandlerResult = {
      type: 'daraja',
      body: { ResultCode: '0', ResultDesc: 'OK' },
    }
    expect(withNumber.type).toBe('daraja')
    expect(withString.type).toBe('daraja')
  })

  it('discriminant narrows the union correctly at runtime', () => {
    const results: HandlerResult[] = [
      { type: 'api', body: { data: 1 } },
      { type: 'daraja', body: { ResultCode: 0, ResultDesc: 'OK' } },
    ]
    for (const result of results) {
      if (result.type === 'api') {
        expect(result.body).toEqual({ data: 1 })
      } else {
        expect((result.body as { ResultCode: number }).ResultCode).toBe(0)
      }
    }
  })
})

// ─── Awaitable<T> ─────────────────────────────────────────────────────────────

describe('Awaitable<T>', () => {
  async function resolveAwaitable<T>(value: Awaitable<T>): Promise<T> {
    return value instanceof Promise ? value : Promise.resolve(value)
  }

  it('resolves a plain value', async () => {
    const result = await resolveAwaitable<number>(42)
    expect(result).toBe(42)
  })

  it('resolves a Promise value', async () => {
    const result = await resolveAwaitable<string>(Promise.resolve('hello'))
    expect(result).toBe('hello')
  })

  it('resolves an async function result', async () => {
    const fn = async (): Awaitable<boolean> => true
    const result = await resolveAwaitable(fn())
    expect(result).toBe(true)
  })

  it('type: Awaitable<void> is void | Promise<void>', () => {
    expectTypeOf<Awaitable<void>>().toEqualTypeOf<void | Promise<void>>()
  })

  it('type: Awaitable<string> is string | Promise<string>', () => {
    expectTypeOf<Awaitable<string>>().toEqualTypeOf<string | Promise<string>>()
  })
})

// ─── AdapterWebhookSecurityConfig ────────────────────────────────────────────

describe('AdapterWebhookSecurityConfig', () => {
  it('all fields are optional', () => {
    const empty: AdapterWebhookSecurityConfig = {}
    expect(empty).toBeDefined()
  })

  it('accepts all fields populated', () => {
    const config: AdapterWebhookSecurityConfig = {
      skipIPCheck: true,
      webhookSecret: 'super-secret',
      requireHMAC: true,
      signatureHeader: 'x-mpesa-signature',
    }
    expect(config.skipIPCheck).toBe(true)
    expect(config.webhookSecret).toBe('super-secret')
    expect(config.requireHMAC).toBe(true)
    expect(config.signatureHeader).toBe('x-mpesa-signature')
  })

  it('type: skipIPCheck is boolean | undefined', () => {
    expectTypeOf<AdapterWebhookSecurityConfig['skipIPCheck']>().toEqualTypeOf<boolean | undefined>()
  })

  it('type: webhookSecret is string | undefined', () => {
    expectTypeOf<AdapterWebhookSecurityConfig['webhookSecret']>().toEqualTypeOf<
      string | undefined
    >()
  })
})

// ─── MpesaAdapterConfig ───────────────────────────────────────────────────────

describe('MpesaAdapterConfig', () => {
  const base: MpesaAdapterConfig = {
    consumerKey: 'ck',
    consumerSecret: 'cs',
    environment: 'sandbox',
    callbackUrl: 'https://example.com/cb',
  }

  it('accepts a minimal config with only required fields', () => {
    expect(base.callbackUrl).toBe('https://example.com/cb')
  })

  it('callbackUrl is required (present in the base)', () => {
    expectTypeOf<MpesaAdapterConfig['callbackUrl']>().toEqualTypeOf<string>()
  })

  it('routePrefix is optional string', () => {
    const config: MpesaAdapterConfig = { ...base, routePrefix: '/api' }
    expect(config.routePrefix).toBe('/api')
    expectTypeOf<MpesaAdapterConfig['routePrefix']>().toEqualTypeOf<string | undefined>()
  })

  it('resultUrl is optional', () => {
    expectTypeOf<MpesaAdapterConfig['resultUrl']>().toEqualTypeOf<string | undefined>()
  })

  it('queueTimeoutUrl is optional', () => {
    expectTypeOf<MpesaAdapterConfig['queueTimeoutUrl']>().toEqualTypeOf<string | undefined>()
  })

  it('accepts balance sub-config', () => {
    const config: MpesaAdapterConfig = {
      ...base,
      balance: {
        shortCode: '600123',
        resultUrl: 'https://a.com',
        queueTimeoutUrl: 'https://b.com',
      },
    }
    expect(config.balance?.shortCode).toBe('600123')
  })

  it('accepts reversal sub-config', () => {
    const config: MpesaAdapterConfig = {
      ...base,
      reversal: { resultUrl: 'https://a.com', queueTimeoutUrl: 'https://b.com' },
    }
    expect(config.reversal?.resultUrl).toBe('https://a.com')
  })

  it('accepts txStatus sub-config', () => {
    const config: MpesaAdapterConfig = {
      ...base,
      txStatus: { resultUrl: 'https://a.com', queueTimeoutUrl: 'https://b.com' },
    }
    expect(config.txStatus?.queueTimeoutUrl).toBe('https://b.com')
  })

  it('accepts tax sub-config', () => {
    const config: MpesaAdapterConfig = {
      ...base,
      tax: { partyA: '600100', resultUrl: 'https://a.com', queueTimeoutUrl: 'https://b.com' },
    }
    expect(config.tax?.partyA).toBe('600100')
  })

  it('accepts b2c sub-config', () => {
    const config: MpesaAdapterConfig = {
      ...base,
      b2c: { partyA: '600200', resultUrl: 'https://a.com', queueTimeoutUrl: 'https://b.com' },
    }
    expect(config.b2c?.partyA).toBe('600200')
  })

  it('accepts c2b sub-config', () => {
    const config: MpesaAdapterConfig = {
      ...base,
      c2b: {
        shortCode: '600300',
        confirmationUrl: 'https://a.com',
        validationUrl: 'https://b.com',
        responseType: 'Completed',
        apiVersion: 'v2',
      },
    }
    expect(config.c2b?.responseType).toBe('Completed')
  })

  it('accepts b2b sub-config', () => {
    const config: MpesaAdapterConfig = {
      ...base,
      b2b: { receiverShortCode: '600400', callbackUrl: 'https://a.com' },
    }
    expect(config.b2b?.receiverShortCode).toBe('600400')
  })

  it('onStkSuccess hook is callable with StkSuccessPayload', async () => {
    const hook = vi.fn().mockResolvedValue(undefined)
    const config: MpesaAdapterConfig = { ...base, onStkSuccess: hook }
    const payload: StkSuccessPayload = {
      receiptNumber: 'RCP1',
      amount: 100,
      phone: '254712345678',
      checkoutRequestId: 'chk-1',
      merchantRequestId: 'mrch-1',
    }
    await config.onStkSuccess!(payload)
    expect(hook).toHaveBeenCalledWith(payload)
  })

  it('onStkFailure hook is callable with StkFailurePayload', async () => {
    const hook = vi.fn().mockResolvedValue(undefined)
    const config: MpesaAdapterConfig = { ...base, onStkFailure: hook }
    const payload: StkFailurePayload = {
      resultCode: 1032,
      resultDesc: 'Cancelled',
      checkoutRequestId: 'chk-1',
      merchantRequestId: 'mrch-1',
    }
    await config.onStkFailure!(payload)
    expect(hook).toHaveBeenCalledWith(payload)
  })

  it('onStkSuccess hook accepts a synchronous return (plain void)', () => {
    const syncHook = vi.fn().mockReturnValue(undefined)
    const config: MpesaAdapterConfig = { ...base, onStkSuccess: syncHook }
    expect(config.onStkSuccess).toBe(syncHook)
  })

  it('all hook fields are optional', () => {
    const config: MpesaAdapterConfig = { ...base }
    expect(config.onStkSuccess).toBeUndefined()
    expect(config.onStkFailure).toBeUndefined()
    expect(config.onC2BValidation).toBeUndefined()
    expect(config.onC2BConfirmation).toBeUndefined()
    expect(config.onAccountBalanceResult).toBeUndefined()
    expect(config.onReversalResult).toBeUndefined()
    expect(config.onTxStatusResult).toBeUndefined()
    expect(config.onTaxResult).toBeUndefined()
    expect(config.onB2BCheckoutCallback).toBeUndefined()
    expect(config.onB2CResult).toBeUndefined()
    expect(config.onB2CDisbursementResult).toBeUndefined()
  })
})
