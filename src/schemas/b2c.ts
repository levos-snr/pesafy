import { z } from 'zod'
import { KesAmountSchema, NonEmptyStringSchema, UrlSchema } from './common'

const B2CAsyncResponseSchema = z
  .object({
    ConversationID: z.string(),
    OriginatorConversationID: z.string(),
    ResponseCode: z.string(),
    ResponseDescription: z.string(),
  })
  .passthrough()

/** B2C Account Top Up (BusinessPayToBulk) */
export const B2CRequestSchema = z.object({
  commandId: z.literal('BusinessPayToBulk'),
  amount: KesAmountSchema,
  partyA: NonEmptyStringSchema,
  partyB: NonEmptyStringSchema,
  accountReference: NonEmptyStringSchema,
  requester: z.string().optional(),
  remarks: z.string().optional(),
  resultUrl: UrlSchema,
  queueTimeOutUrl: UrlSchema,
})

export const B2CResponseSchema = B2CAsyncResponseSchema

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

export const B2CDisbursementResponseSchema = B2CAsyncResponseSchema
