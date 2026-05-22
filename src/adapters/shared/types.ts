import type { AccountBalanceResult } from '../../mpesa/account-balance'
import type { B2BExpressCheckoutCallback } from '../../mpesa/b2b-express-checkout'
import type { B2CResult } from '../../mpesa/b2c'
import type { B2CDisbursementResult } from '../../mpesa/b2c-disbursement'
import type {
  C2BConfirmationPayload,
  C2BValidationPayload,
  C2BValidationResponse,
} from '../../mpesa/c2b'
import type { MpesaConfig } from '../../mpesa/types'
import type { ReversalResult } from '../../mpesa/reversal'
import type { TaxRemittanceResult } from '../../mpesa/tax-remittance'
import type { TransactionStatusResult } from '../../mpesa/transaction-status'
import type { AdapterWebhookSecurityConfig } from '../webhook-guard'

export type { AdapterWebhookSecurityConfig }

export type Awaitable<T> = T | Promise<T>

export interface StkSuccessPayload {
  receiptNumber: string | null
  amount: number | null
  phone: string | null
  checkoutRequestId: string
  merchantRequestId: string
}

export interface StkFailurePayload {
  resultCode: number
  resultDesc: string
  checkoutRequestId: string
  merchantRequestId: string
}

export interface MpesaAdapterConfig extends MpesaConfig, AdapterWebhookSecurityConfig {
  /** STK Push callback URL (required) */
  callbackUrl: string
  /** Default ResultURL for async APIs (balance, reversal, tx-status, b2c, tax) */
  resultUrl?: string
  /** Default QueueTimeOutURL */
  queueTimeoutUrl?: string
  /** Prefix for all routes — default "" */
  routePrefix?: string

  balance?: { resultUrl?: string; queueTimeoutUrl?: string; shortCode?: string }
  reversal?: { resultUrl?: string; queueTimeoutUrl?: string }
  txStatus?: { resultUrl?: string; queueTimeoutUrl?: string }
  tax?: { resultUrl?: string; queueTimeoutUrl?: string; partyA?: string }
  b2c?: { resultUrl?: string; queueTimeoutUrl?: string; partyA?: string }
  c2b?: {
    shortCode?: string
    confirmationUrl?: string
    validationUrl?: string
    responseType?: 'Completed' | 'Cancelled'
    apiVersion?: 'v1' | 'v2'
  }
  b2b?: { receiverShortCode?: string; callbackUrl?: string }

  onStkSuccess?: (data: StkSuccessPayload) => Awaitable<void>
  onStkFailure?: (data: StkFailurePayload) => Awaitable<void>
  onC2BValidation?: (payload: C2BValidationPayload) => Awaitable<C2BValidationResponse>
  onC2BConfirmation?: (payload: C2BConfirmationPayload) => Awaitable<void>
  onAccountBalanceResult?: (result: AccountBalanceResult) => Awaitable<void>
  onReversalResult?: (result: ReversalResult) => Awaitable<void>
  onTxStatusResult?: (result: TransactionStatusResult) => Awaitable<void>
  onTaxResult?: (result: TaxRemittanceResult) => Awaitable<void>
  onB2BCheckoutCallback?: (callback: B2BExpressCheckoutCallback) => Awaitable<void>
  onB2CResult?: (result: B2CResult) => Awaitable<void>
  onB2CDisbursementResult?: (result: B2CDisbursementResult) => Awaitable<void>
}

export interface HandlerContext {
  body: unknown
  rawBody?: string
  requestIP: string
  getHeader: (name: string) => string | undefined
}

export type HandlerResult =
  | { type: 'api'; body: unknown }
  | {
      type: 'daraja'
      body: { ResultCode: number | string; ResultDesc: string; ThirdPartyTransID?: string }
    }
