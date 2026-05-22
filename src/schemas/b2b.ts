import { z } from 'zod'
import { KesAmountSchema, NonEmptyStringSchema, UrlSchema } from './common'

const B2BAsyncResponseSchema = z
  .object({
    ConversationID: z.string(),
    OriginatorConversationID: z.string(),
    ResponseCode: z.string(),
    ResponseDescription: z.string(),
  })
  .passthrough()

const B2BPaymentBaseSchema = z.object({
  amount: KesAmountSchema,
  partyA: NonEmptyStringSchema,
  partyB: NonEmptyStringSchema,
  accountReference: NonEmptyStringSchema,
  requester: z.string().optional(),
  remarks: z.string().optional(),
  resultUrl: UrlSchema,
  queueTimeOutUrl: UrlSchema,
  occasion: z.string().optional(),
})

export const B2BBuyGoodsRequestSchema = B2BPaymentBaseSchema.extend({
  commandId: z.literal('BusinessBuyGoods'),
})

export const B2BPayBillRequestSchema = B2BPaymentBaseSchema.extend({
  commandId: z.literal('BusinessPayBill'),
})

export const B2BBuyGoodsResponseSchema = B2BAsyncResponseSchema
export const B2BPayBillResponseSchema = B2BAsyncResponseSchema

export const B2BExpressCheckoutRequestSchema = z.object({
  primaryShortCode: NonEmptyStringSchema,
  receiverShortCode: NonEmptyStringSchema,
  amount: KesAmountSchema,
  paymentRef: NonEmptyStringSchema,
  callbackUrl: UrlSchema,
  partnerName: NonEmptyStringSchema,
  requestRefId: NonEmptyStringSchema.optional(),
})

export const B2BExpressCheckoutResponseSchema = z
  .object({
    code: z.string(),
    status: z.string(),
  })
  .passthrough()

export const B2BResponseSchema = z
  .object({
    ConversationID: z.string().optional(),
    OriginatorConversationID: z.string().optional(),
    ResponseCode: z.string(),
    ResponseDescription: z.string(),
  })
  .passthrough()
