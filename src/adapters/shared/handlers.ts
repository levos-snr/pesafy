import { Mpesa } from '../../mpesa'
import {
  type AccountBalanceRequest,
  type AccountBalanceResult,
  getAccountBalanceRawBalance,
  isAccountBalanceSuccess,
  parseAccountBalance,
} from '../../mpesa/account-balance'
import {
  type B2BExpressCheckoutCallback,
  getB2BAmount,
  getB2BConversationId,
  getB2BTransactionId,
  isB2BCheckoutCallback,
  isB2BCheckoutCancelled,
  isB2BCheckoutSuccess,
} from '../../mpesa/b2b-express-checkout'
import {
  type B2CResult,
  getB2CAmount,
  getB2COriginatorConversationId,
  getB2CTransactionId,
  isB2CResult,
  isB2CSuccess,
} from '../../mpesa/b2c'
import {
  type B2CDisbursementResult,
  isB2CDisbursementResult,
  isB2CDisbursementSuccess,
} from '../../mpesa/b2c-disbursement'
import type {
  BillManagerBulkInvoiceRequest,
  BillManagerCancelBulkInvoiceRequest,
  BillManagerCancelInvoiceRequest,
  BillManagerOptInRequest,
  BillManagerReconciliationRequest,
  BillManagerSingleInvoiceRequest,
} from '../../mpesa/bill-manager'
import {
  acceptC2BValidation,
  type C2BConfirmationPayload,
  type C2BValidationPayload,
} from '../../mpesa/c2b'
import type { DynamicQRRequest } from '../../mpesa/dynamic-qr'
import {
  type ReversalRequest,
  type ReversalResult,
  isReversalResult,
  isReversalSuccess,
  getReversalTransactionId,
} from '../../mpesa/reversal'
import {
  type TaxRemittanceRequest,
  isTaxRemittanceResult,
  isTaxRemittanceSuccess,
} from '../../mpesa/tax-remittance'
import {
  isTransactionStatusResult,
  isTransactionStatusSuccess,
} from '../../mpesa/transaction-status'
import {
  extractAmount,
  extractPhoneNumber,
  extractTransactionId,
  isSuccessfulCallback,
} from '../../mpesa/webhooks'
import { PesafyError } from '../../utils/errors'
import { guardWebhookRequest } from '../webhook-guard'
import { fireHook, resolveUrl } from './helpers'
import type { RouteOperationId } from './route-definitions'
import type {
  HandlerContext,
  HandlerResult,
  MpesaAdapterConfig,
  StkFailurePayload,
  StkSuccessPayload,
} from './types'

async function runWebhookGuard(ctx: HandlerContext, config: MpesaAdapterConfig): Promise<void> {
  const allowed = await guardWebhookRequest(ctx.requestIP, ctx.rawBody, ctx.getHeader, config)
  if (!allowed) {
    throw new PesafyError({
      code: 'AUTH_FAILED',
      message: 'Webhook verification failed: invalid source IP or HMAC signature',
      statusCode: 403,
    })
  }
}

export function createRouteHandlers(
  mpesa: Mpesa,
  config: MpesaAdapterConfig,
): Record<RouteOperationId, (ctx: HandlerContext) => Promise<HandlerResult>> {
  return {
    'stk.push': async (ctx) => {
      const { amount, phoneNumber, accountReference, transactionDesc, transactionType, partyB } =
        ctx.body as {
          amount: number
          phoneNumber: string
          accountReference?: string
          transactionDesc?: string
          transactionType?: 'CustomerPayBillOnline' | 'CustomerBuyGoodsOnline'
          partyB?: string
        }

      if (!amount || amount <= 0)
        throw new PesafyError({ code: 'VALIDATION_ERROR', message: 'amount must be > 0' })
      if (!phoneNumber)
        throw new PesafyError({ code: 'VALIDATION_ERROR', message: 'phoneNumber is required' })

      const result = await mpesa.stkPush({
        amount,
        phoneNumber,
        callbackUrl: config.callbackUrl,
        accountReference: accountReference ?? `REF-${Date.now().toString(36).toUpperCase()}`,
        transactionDesc: transactionDesc ?? 'Payment',
        ...(transactionType !== undefined ? { transactionType } : {}),
        ...(partyB !== undefined ? { partyB } : {}),
      })

      return { type: 'api', body: result }
    },

    'stk.query': async (ctx) => {
      const { checkoutRequestId } = ctx.body as { checkoutRequestId: string }
      if (!checkoutRequestId)
        throw new PesafyError({
          code: 'VALIDATION_ERROR',
          message: 'checkoutRequestId is required',
        })
      const result = await mpesa.stkQuery({ checkoutRequestId })
      return { type: 'api', body: result }
    },

    'stk.callback': async (ctx) => {
      await runWebhookGuard(ctx, config)

      const webhook = ctx.body as import('../../mpesa/webhooks').StkPushWebhook
      const cb = webhook?.Body?.stkCallback
      if (!cb) return { type: 'daraja', body: { ResultCode: 0, ResultDesc: 'Accepted' } }

      if (isSuccessfulCallback(webhook)) {
        const payload: StkSuccessPayload = {
          receiptNumber: extractTransactionId(webhook),
          amount: extractAmount(webhook),
          phone: extractPhoneNumber(webhook),
          checkoutRequestId: cb.CheckoutRequestID,
          merchantRequestId: cb.MerchantRequestID,
        }
        console.info('[pesafy] STK success:', payload)
        fireHook(
          config.onStkSuccess ? () => Promise.resolve(config.onStkSuccess!(payload)) : undefined,
          'onStkSuccess',
        )
      } else {
        const payload: StkFailurePayload = {
          resultCode: cb.ResultCode,
          resultDesc: cb.ResultDesc,
          checkoutRequestId: cb.CheckoutRequestID,
          merchantRequestId: cb.MerchantRequestID,
        }
        console.warn('[pesafy] STK failure:', payload)
        fireHook(
          config.onStkFailure ? () => Promise.resolve(config.onStkFailure!(payload)) : undefined,
          'onStkFailure',
        )
      }

      return { type: 'daraja', body: { ResultCode: 0, ResultDesc: 'Accepted' } }
    },

    'c2b.register': async (ctx) => {
      const {
        shortCode = config.c2b?.shortCode,
        confirmationUrl = config.c2b?.confirmationUrl,
        validationUrl = config.c2b?.validationUrl,
        responseType = config.c2b?.responseType ?? 'Completed',
        apiVersion = config.c2b?.apiVersion ?? 'v2',
      } = ctx.body as {
        shortCode?: string
        confirmationUrl?: string
        validationUrl?: string
        responseType?: 'Completed' | 'Cancelled'
        apiVersion?: 'v1' | 'v2'
      }

      if (!shortCode)
        throw new PesafyError({ code: 'VALIDATION_ERROR', message: 'shortCode is required' })
      if (!confirmationUrl)
        throw new PesafyError({ code: 'VALIDATION_ERROR', message: 'confirmationUrl is required' })
      if (!validationUrl)
        throw new PesafyError({ code: 'VALIDATION_ERROR', message: 'validationUrl is required' })

      const result = await mpesa.registerC2BUrls({
        shortCode,
        responseType,
        confirmationUrl,
        validationUrl,
        apiVersion,
      })
      return { type: 'api', body: result }
    },

    'c2b.simulate': async (ctx) => {
      const { commandId, amount, msisdn, billRefNumber, shortCode, apiVersion } = ctx.body as {
        commandId: 'CustomerPayBillOnline' | 'CustomerBuyGoodsOnline'
        amount: number
        msisdn: string | number
        billRefNumber?: string
        shortCode?: string | number
        apiVersion?: 'v1' | 'v2'
      }

      if (!commandId)
        throw new PesafyError({ code: 'VALIDATION_ERROR', message: 'commandId is required' })
      if (!amount || amount <= 0)
        throw new PesafyError({ code: 'VALIDATION_ERROR', message: 'amount must be > 0' })
      if (!msisdn)
        throw new PesafyError({ code: 'VALIDATION_ERROR', message: 'msisdn is required' })

      const result = await mpesa.simulateC2B({
        shortCode: shortCode ?? config.c2b?.shortCode ?? '',
        commandId,
        amount,
        msisdn,
        apiVersion: apiVersion ?? config.c2b?.apiVersion ?? 'v2',
        ...(billRefNumber !== undefined ? { billRefNumber } : {}),
      })
      return { type: 'api', body: result }
    },

    'c2b.validation': async (ctx) => {
      await runWebhookGuard(ctx, config)
      const payload = ctx.body as C2BValidationPayload
      const response = config.onC2BValidation
        ? await config.onC2BValidation(payload)
        : acceptC2BValidation()
      return { type: 'daraja', body: response }
    },

    // FIX (Issue 2): Added runWebhookGuard to all inbound webhook/callback/result handlers.
    'c2b.confirmation': async (ctx) => {
      await runWebhookGuard(ctx, config)
      const payload = ctx.body as C2BConfirmationPayload
      console.info('[pesafy] C2B confirmation:', {
        transactionId: payload.TransID,
        amount: payload.TransAmount,
        billRef: payload.BillRefNumber,
      })
      fireHook(
        config.onC2BConfirmation
          ? () => Promise.resolve(config.onC2BConfirmation!(payload))
          : undefined,
        'onC2BConfirmation',
      )
      return { type: 'daraja', body: { ResultCode: 0, ResultDesc: 'Success' } }
    },

    'balance.query': async (ctx) => {
      const body = ctx.body as Partial<AccountBalanceRequest> & {
        resultUrl?: string
        queueTimeoutUrl?: string
      }
      const result = await mpesa.accountBalance({
        partyA: body.partyA ?? config.balance?.shortCode ?? '',
        identifierType: body.identifierType ?? '4',
        resultUrl: resolveUrl(
          body.resultUrl,
          config.balance?.resultUrl,
          config.resultUrl,
          'resultUrl',
        ),
        queueTimeOutUrl: resolveUrl(
          body.queueTimeoutUrl,
          config.balance?.queueTimeoutUrl,
          config.queueTimeoutUrl,
          'queueTimeoutUrl',
        ),
        ...(body.remarks !== undefined ? { remarks: body.remarks } : {}),
      })
      return { type: 'api', body: result }
    },

    // FIX (Issue 2): Added runWebhookGuard.
    'balance.result': async (ctx) => {
      await runWebhookGuard(ctx, config)
      const body = ctx.body as unknown
      if (!isAccountBalanceSuccess(body as AccountBalanceResult)) {
        console.warn('[pesafy] Account balance failed:', body)
      } else {
        const raw = getAccountBalanceRawBalance(body as AccountBalanceResult)
        console.info('[pesafy] Account balance:', raw ? parseAccountBalance(raw) : body)
      }
      fireHook(
        config.onAccountBalanceResult
          ? () => Promise.resolve(config.onAccountBalanceResult!(body as AccountBalanceResult))
          : undefined,
        'onAccountBalanceResult',
      )
      return { type: 'daraja', body: { ResultCode: 0, ResultDesc: 'Accepted' } }
    },

    'qr.generate': async (ctx) => {
      const result = await mpesa.generateDynamicQR(ctx.body as DynamicQRRequest)
      return { type: 'api', body: result }
    },

    'reversal.request': async (ctx) => {
      const body = ctx.body as Partial<ReversalRequest> & {
        resultUrl?: string
        queueTimeoutUrl?: string
      }
      if (!body.transactionId)
        throw new PesafyError({ code: 'VALIDATION_ERROR', message: 'transactionId is required' })
      if (!body.receiverParty)
        throw new PesafyError({ code: 'VALIDATION_ERROR', message: 'receiverParty is required' })
      if (!body.amount || body.amount <= 0)
        throw new PesafyError({ code: 'VALIDATION_ERROR', message: 'amount must be > 0' })

      const result = await mpesa.reverseTransaction({
        transactionId: body.transactionId,
        receiverParty: body.receiverParty,
        amount: body.amount,
        resultUrl: resolveUrl(
          body.resultUrl,
          config.reversal?.resultUrl,
          config.resultUrl,
          'resultUrl',
        ),
        queueTimeOutUrl: resolveUrl(
          body.queueTimeoutUrl,
          config.reversal?.queueTimeoutUrl,
          config.queueTimeoutUrl,
          'queueTimeoutUrl',
        ),
        ...(body.remarks !== undefined ? { remarks: body.remarks } : {}),
        ...(body.occasion !== undefined ? { occasion: body.occasion } : {}),
      })
      return { type: 'api', body: result }
    },

    'reversal.result': async (ctx) => {
      await runWebhookGuard(ctx, config)
      const body = ctx.body as unknown
      if (isReversalResult(body)) {
        if (isReversalSuccess(body)) {
          console.info('[pesafy] Reversal success:', { txId: getReversalTransactionId(body) })
        } else {
          console.warn('[pesafy] Reversal failed:', body.Result.ResultDesc)
        }
        fireHook(
          config.onReversalResult
            ? () => Promise.resolve(config.onReversalResult!(body))
            : undefined,
          'onReversalResult',
        )
      }
      return { type: 'daraja', body: { ResultCode: 0, ResultDesc: 'Accepted' } }
    },

    'txStatus.query': async (ctx) => {
      const body = ctx.body as {
        transactionId?: string
        originalConversationId?: string
        partyA: string
        identifierType: '1' | '2' | '4'
        resultUrl?: string
        queueTimeoutUrl?: string
        remarks?: string
        occasion?: string
      }
      const result = await mpesa.transactionStatus({
        ...(body.transactionId !== undefined ? { transactionId: body.transactionId } : {}),
        ...(body.originalConversationId !== undefined
          ? { originalConversationId: body.originalConversationId }
          : {}),
        partyA: body.partyA,
        identifierType: body.identifierType,
        resultUrl: resolveUrl(
          body.resultUrl,
          config.txStatus?.resultUrl,
          config.resultUrl,
          'resultUrl',
        ),
        queueTimeOutUrl: resolveUrl(
          body.queueTimeoutUrl,
          config.txStatus?.queueTimeoutUrl,
          config.queueTimeoutUrl,
          'queueTimeoutUrl',
        ),
        ...(body.remarks !== undefined ? { remarks: body.remarks } : {}),
        ...(body.occasion !== undefined ? { occasion: body.occasion } : {}),
      })
      return { type: 'api', body: result }
    },

    'txStatus.result': async (ctx) => {
      await runWebhookGuard(ctx, config)
      const body = ctx.body as unknown
      if (isTransactionStatusResult(body)) {
        if (isTransactionStatusSuccess(body)) {
          console.info('[pesafy] Transaction status success:', body.Result.TransactionID)
        } else {
          console.warn('[pesafy] Transaction status failed:', body.Result.ResultDesc)
        }
        fireHook(
          config.onTxStatusResult
            ? () => Promise.resolve(config.onTxStatusResult!(body))
            : undefined,
          'onTxStatusResult',
        )
      }
      return { type: 'daraja', body: { ResultCode: 0, ResultDesc: 'Accepted' } }
    },

    'tax.remit': async (ctx) => {
      const body = ctx.body as Partial<TaxRemittanceRequest> & {
        resultUrl?: string
        queueTimeoutUrl?: string
      }
      if (!body.amount || body.amount <= 0)
        throw new PesafyError({ code: 'VALIDATION_ERROR', message: 'amount must be > 0' })
      if (!body.accountReference)
        throw new PesafyError({
          code: 'VALIDATION_ERROR',
          message: 'accountReference (KRA PRN) is required',
        })

      const result = await mpesa.remitTax({
        amount: body.amount,
        partyA: body.partyA ?? config.tax?.partyA ?? '',
        accountReference: body.accountReference,
        resultUrl: resolveUrl(body.resultUrl, config.tax?.resultUrl, config.resultUrl, 'resultUrl'),
        queueTimeOutUrl: resolveUrl(
          body.queueTimeoutUrl,
          config.tax?.queueTimeoutUrl,
          config.queueTimeoutUrl,
          'queueTimeoutUrl',
        ),
        ...(body.partyB !== undefined ? { partyB: body.partyB } : {}),
        ...(body.remarks !== undefined ? { remarks: body.remarks } : {}),
      })
      return { type: 'api', body: result }
    },

    'tax.result': async (ctx) => {
      await runWebhookGuard(ctx, config)
      const body = ctx.body as unknown
      if (isTaxRemittanceResult(body)) {
        if (isTaxRemittanceSuccess(body)) {
          console.info('[pesafy] Tax remittance success:', body.Result.TransactionID)
        } else {
          console.warn('[pesafy] Tax remittance failed:', body.Result.ResultDesc)
        }
        fireHook(
          config.onTaxResult ? () => Promise.resolve(config.onTaxResult!(body)) : undefined,
          'onTaxResult',
        )
      }
      return { type: 'daraja', body: { ResultCode: 0, ResultDesc: 'Accepted' } }
    },

    'b2b.checkout': async (ctx) => {
      const body = ctx.body as {
        primaryShortCode: string
        receiverShortCode?: string
        amount: number
        paymentRef: string
        partnerName: string
        callbackUrl?: string
        requestRefId?: string
      }

      if (!body.primaryShortCode)
        throw new PesafyError({ code: 'VALIDATION_ERROR', message: 'primaryShortCode is required' })
      if (!body.amount || body.amount <= 0)
        throw new PesafyError({ code: 'VALIDATION_ERROR', message: 'amount must be > 0' })
      if (!body.paymentRef)
        throw new PesafyError({ code: 'VALIDATION_ERROR', message: 'paymentRef is required' })
      if (!body.partnerName)
        throw new PesafyError({ code: 'VALIDATION_ERROR', message: 'partnerName is required' })

      const receiverShortCode = body.receiverShortCode ?? config.b2b?.receiverShortCode ?? ''
      if (!receiverShortCode)
        throw new PesafyError({
          code: 'VALIDATION_ERROR',
          message: 'receiverShortCode is required',
        })

      const callbackUrl = body.callbackUrl ?? config.b2b?.callbackUrl ?? ''
      if (!callbackUrl)
        throw new PesafyError({ code: 'VALIDATION_ERROR', message: 'callbackUrl is required' })

      const result = await mpesa.b2bExpressCheckout({
        primaryShortCode: body.primaryShortCode,
        receiverShortCode,
        amount: body.amount,
        paymentRef: body.paymentRef,
        callbackUrl,
        partnerName: body.partnerName,
        ...(body.requestRefId !== undefined ? { requestRefId: body.requestRefId } : {}),
      })
      return { type: 'api', body: result }
    },

    'b2b.callback': async (ctx) => {
      await runWebhookGuard(ctx, config)
      const body = ctx.body as unknown
      if (!isB2BCheckoutCallback(body)) {
        console.warn('[pesafy] Unknown B2B callback payload')
        return { type: 'daraja', body: { ResultCode: 0, ResultDesc: 'Accepted' } }
      }

      const callback = body as B2BExpressCheckoutCallback
      if (isB2BCheckoutSuccess(callback)) {
        console.info('[pesafy] B2B checkout success:', {
          txId: getB2BTransactionId(callback),
          conversationId: getB2BConversationId(callback),
          amount: getB2BAmount(callback),
        })
      } else if (isB2BCheckoutCancelled(callback)) {
        console.warn('[pesafy] B2B checkout cancelled by merchant')
      } else {
        console.warn('[pesafy] B2B checkout failed:', callback.resultDesc)
      }

      fireHook(
        config.onB2BCheckoutCallback
          ? () => Promise.resolve(config.onB2BCheckoutCallback!(callback))
          : undefined,
        'onB2BCheckoutCallback',
      )
      return { type: 'daraja', body: { ResultCode: 0, ResultDesc: 'Accepted' } }
    },

    'b2c.payment': async (ctx) => {
      const body = ctx.body as {
        commandId: 'BusinessPayToBulk'
        amount: number
        partyA?: string
        partyB: string
        accountReference: string
        requester?: string
        remarks?: string
        resultUrl?: string
        queueTimeoutUrl?: string
      }

      if (body.commandId !== 'BusinessPayToBulk')
        throw new PesafyError({
          code: 'VALIDATION_ERROR',
          message: 'commandId must be "BusinessPayToBulk"',
        })
      if (!body.amount || body.amount <= 0)
        throw new PesafyError({ code: 'VALIDATION_ERROR', message: 'amount must be > 0' })
      if (!body.partyB)
        throw new PesafyError({ code: 'VALIDATION_ERROR', message: 'partyB is required' })
      if (!body.accountReference)
        throw new PesafyError({ code: 'VALIDATION_ERROR', message: 'accountReference is required' })

      const result = await mpesa.b2cPayment({
        commandId: 'BusinessPayToBulk',
        amount: body.amount,
        partyA: body.partyA ?? config.b2c?.partyA ?? '',
        partyB: body.partyB,
        accountReference: body.accountReference,
        resultUrl: resolveUrl(body.resultUrl, config.b2c?.resultUrl, config.resultUrl, 'resultUrl'),
        queueTimeOutUrl: resolveUrl(
          body.queueTimeoutUrl,
          config.b2c?.queueTimeoutUrl,
          config.queueTimeoutUrl,
          'queueTimeoutUrl',
        ),
        ...(body.requester !== undefined ? { requester: body.requester } : {}),
        ...(body.remarks !== undefined ? { remarks: body.remarks } : {}),
      })
      return { type: 'api', body: result }
    },

    'b2c.result': async (ctx) => {
      await runWebhookGuard(ctx, config)
      const body = ctx.body as unknown
      if (isB2CResult(body)) {
        if (isB2CSuccess(body)) {
          console.info('[pesafy] B2C success:', {
            txId: getB2CTransactionId(body),
            amount: getB2CAmount(body),
            origConvId: getB2COriginatorConversationId(body),
          })
        } else {
          console.warn('[pesafy] B2C failed:', body.Result.ResultDesc)
        }
        fireHook(
          config.onB2CResult ? () => Promise.resolve(config.onB2CResult!(body)) : undefined,
          'onB2CResult',
        )
      }
      return { type: 'daraja', body: { ResultCode: 0, ResultDesc: 'Accepted' } }
    },

    'b2c.disburse': async (ctx) => {
      const body = ctx.body as {
        originatorConversationId: string
        commandId: 'BusinessPayment' | 'SalaryPayment' | 'PromotionPayment'
        amount: number
        partyA: string
        partyB: string
        remarks: string
        resultUrl?: string
        queueTimeoutUrl?: string
        occasion?: string
      }

      const result = await mpesa.b2cDisbursement({
        originatorConversationId: body.originatorConversationId,
        commandId: body.commandId,
        amount: body.amount,
        partyA: body.partyA,
        partyB: body.partyB,
        remarks: body.remarks,
        resultUrl: resolveUrl(body.resultUrl, config.b2c?.resultUrl, config.resultUrl, 'resultUrl'),
        queueTimeOutUrl: resolveUrl(
          body.queueTimeoutUrl,
          config.b2c?.queueTimeoutUrl,
          config.queueTimeoutUrl,
          'queueTimeoutUrl',
        ),
        ...(body.occasion !== undefined ? { occasion: body.occasion } : {}),
      })
      return { type: 'api', body: result }
    },

    'b2c.disburse.result': async (ctx) => {
      await runWebhookGuard(ctx, config)
      const body = ctx.body as unknown
      if (isB2CDisbursementResult(body)) {
        if (isB2CDisbursementSuccess(body)) {
          console.info('[pesafy] B2C disbursement success:', body.Result.TransactionID)
        } else {
          console.warn('[pesafy] B2C disbursement failed:', body.Result.ResultDesc)
        }
        fireHook(
          config.onB2CDisbursementResult
            ? () => Promise.resolve(config.onB2CDisbursementResult!(body))
            : undefined,
          'onB2CDisbursementResult',
        )
      }
      return { type: 'daraja', body: { ResultCode: 0, ResultDesc: 'Accepted' } }
    },

    'bills.optin': async (ctx) => {
      const result = await mpesa.billManagerOptIn(ctx.body as BillManagerOptInRequest)
      return { type: 'api', body: result }
    },

    'bills.optin.patch': async (ctx) => {
      const result = await mpesa.updateOptIn(ctx.body as BillManagerOptInRequest)
      return { type: 'api', body: result }
    },

    'bills.invoice': async (ctx) => {
      const result = await mpesa.sendInvoice(ctx.body as BillManagerSingleInvoiceRequest)
      return { type: 'api', body: result }
    },

    'bills.invoice.delete': async (ctx) => {
      const result = await mpesa.cancelInvoice(ctx.body as BillManagerCancelInvoiceRequest)
      return { type: 'api', body: result }
    },

    'bills.invoice.bulk': async (ctx) => {
      const result = await mpesa.sendBulkInvoices(ctx.body as BillManagerBulkInvoiceRequest)
      return { type: 'api', body: result }
    },

    'bills.invoice.bulk.delete': async (ctx) => {
      const result = await mpesa.cancelBulkInvoices(ctx.body as BillManagerCancelBulkInvoiceRequest)
      return { type: 'api', body: result }
    },

    'bills.reconcile': async (ctx) => {
      const result = await mpesa.reconcilePayment(ctx.body as BillManagerReconciliationRequest)
      return { type: 'api', body: result }
    },

    health: async () => ({
      type: 'api' as const,
      body: { ok: true, environment: mpesa.environment, ts: new Date().toISOString() },
    }),
  }
}
