import { z } from 'zod'
import { NonEmptyStringSchema, UrlSchema } from './common'

export const OriginatorConversationRequestSchema = z.object({
  originatorConversationId: NonEmptyStringSchema,
  queueTimeoutUrl: UrlSchema,
  resultUrl: UrlSchema,
  remarks: NonEmptyStringSchema.optional(),
})

export const TransactionStatusRequestSchema = OriginatorConversationRequestSchema.extend({
  transactionId: NonEmptyStringSchema,
  identifierType: z.enum(['1', '2', '4']),
  partyA: NonEmptyStringSchema,
})

export const AccountBalanceRequestSchema = OriginatorConversationRequestSchema.extend({
  partyA: NonEmptyStringSchema,
  identifierType: z.enum(['1', '2', '4']),
})

export const ReversalRequestSchema = OriginatorConversationRequestSchema.extend({
  transactionId: NonEmptyStringSchema,
  amount: z.number().positive(),
  receiverParty: NonEmptyStringSchema,
  receiverIdentifierType: z.enum(['1', '2', '4']),
})

export const TaxRemittanceRequestSchema = OriginatorConversationRequestSchema.extend({
  amount: z.number().positive(),
  partyA: NonEmptyStringSchema,
  partyB: NonEmptyStringSchema,
  taxType: NonEmptyStringSchema,
})

export const AsyncApiResponseSchema = z
  .object({
    ConversationID: z.string().optional(),
    OriginatorConversationID: z.string().optional(),
    ResponseCode: z.string(),
    ResponseDescription: z.string(),
  })
  .passthrough()

export const DynamicQRRequestSchema = z.object({
  merchantName: NonEmptyStringSchema.max(23),
  refNo: NonEmptyStringSchema,
  amount: z.number().nonnegative(),
  trxCode: z.enum(['BG', 'WA', 'PB', 'SM', 'SB']),
  cpi: NonEmptyStringSchema,
  size: z.enum(['300', '200', '100', '50']).optional(),
})

export const DynamicQRResponseSchema = z
  .object({
    ResponseCode: z.string(),
    ResponseDescription: z.string(),
    QRCode: z.string().optional(),
  })
  .passthrough()
