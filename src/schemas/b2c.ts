import { z } from 'zod'
import { KesAmountSchema, NonEmptyStringSchema, UrlSchema } from './common'

export const B2CRequestSchema = z.object({
  initiatorName: NonEmptyStringSchema,
  securityCredential: NonEmptyStringSchema,
  commandId: z.enum(['BusinessPayBill', 'BusinessBuyGoods', 'SalaryPayment', 'PromotionPayment']),
  amount: KesAmountSchema,
  partyA: NonEmptyStringSchema,
  partyB: NonEmptyStringSchema,
  remarks: NonEmptyStringSchema,
  queueTimeoutUrl: UrlSchema,
  resultUrl: UrlSchema,
  occasion: z.string().optional(),
})

export const B2CResponseSchema = z
  .object({
    ConversationID: z.string(),
    OriginatorConversationID: z.string(),
    ResponseCode: z.string(),
    ResponseDescription: z.string(),
  })
  .passthrough()

export const B2CDisbursementRequestSchema = z.object({
  commandId: z.enum(['BusinessPayment', 'SalaryPayment', 'PromotionPayment']),
  amount: z.number().finite().positive(),
  partyA: NonEmptyStringSchema,
  partyB: NonEmptyStringSchema,
  remarks: NonEmptyStringSchema,
  queueTimeOutUrl: UrlSchema,
  resultUrl: UrlSchema,
  originatorConversationId: NonEmptyStringSchema.optional(),
  occasion: z.string().optional(),
})

export const B2CDisbursementResponseSchema = B2CResponseSchema
