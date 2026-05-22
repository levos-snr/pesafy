import { z } from 'zod'
import { KesAmountSchema, NonEmptyStringSchema, UrlSchema } from './common'

const IdentifierTypeSchema = z.enum(['1', '2', '4'])

export const AsyncApiResponseSchema = z
  .object({
    ConversationID: z.string().optional(),
    OriginatorConversationID: z.string().optional(),
    ResponseCode: z.string(),
    ResponseDescription: z.string(),
  })
  .passthrough()

export const TransactionStatusRequestSchema = z
  .object({
    transactionId: z.string().optional(),
    originalConversationId: z.string().optional(),
    partyA: NonEmptyStringSchema,
    identifierType: IdentifierTypeSchema,
    resultUrl: UrlSchema,
    queueTimeOutUrl: UrlSchema,
    commandId: z.literal('TransactionStatusQuery').optional(),
    remarks: z.string().optional(),
    occasion: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.transactionId?.trim() && !data.originalConversationId?.trim()) {
      ctx.addIssue({
        code: 'custom',
        message:
          'Either transactionId (M-Pesa Receipt Number) or originalConversationId is required',
        path: ['transactionId'],
      })
    }
  })

export const TransactionStatusResponseSchema = AsyncApiResponseSchema

export const AccountBalanceRequestSchema = z.object({
  partyA: NonEmptyStringSchema,
  identifierType: IdentifierTypeSchema,
  resultUrl: UrlSchema,
  queueTimeOutUrl: UrlSchema,
  remarks: z.string().optional(),
})

export const AccountBalanceResponseSchema = AsyncApiResponseSchema

export const ReversalRequestSchema = z
  .object({
    transactionId: NonEmptyStringSchema,
    receiverParty: NonEmptyStringSchema,
    receiverIdentifierType: z.literal('11').optional(),
    amount: KesAmountSchema,
    resultUrl: UrlSchema,
    queueTimeOutUrl: UrlSchema,
    remarks: z.string().optional(),
    occasion: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.receiverIdentifierType !== undefined && data.receiverIdentifierType !== '11') {
      ctx.addIssue({
        code: 'custom',
        message: 'receiverIdentifierType must be "11" for the Reversals API',
        path: ['receiverIdentifierType'],
      })
    }
    const remarks = data.remarks ?? 'Transaction Reversal'
    if (remarks.length < 2 || remarks.length > 100) {
      ctx.addIssue({
        code: 'custom',
        message: 'remarks must be between 2 and 100 characters',
        path: ['remarks'],
      })
    }
  })

export const ReversalResponseSchema = AsyncApiResponseSchema

export const TaxRemittanceRequestSchema = z.object({
  amount: KesAmountSchema,
  partyA: NonEmptyStringSchema,
  partyB: z.string().optional(),
  accountReference: NonEmptyStringSchema,
  resultUrl: UrlSchema,
  queueTimeOutUrl: UrlSchema,
  remarks: z.string().optional(),
})

export const TaxRemittanceResponseSchema = AsyncApiResponseSchema

export const DynamicQRRequestSchema = z.object({
  merchantName: NonEmptyStringSchema,
  refNo: NonEmptyStringSchema,
  amount: KesAmountSchema,
  trxCode: z.enum(['BG', 'WA', 'PB', 'SM', 'SB']),
  cpi: NonEmptyStringSchema,
  size: z.number().int().min(1).max(1000).optional(),
})

export const DynamicQRResponseSchema = z
  .object({
    ResponseCode: z.string(),
    RequestID: z.string().optional(),
    ResponseDescription: z.string(),
    QRCode: z.string().optional(),
  })
  .passthrough()
