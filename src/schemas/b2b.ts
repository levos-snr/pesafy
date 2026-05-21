import { z } from 'zod'
import { KesAmountSchema, NonEmptyStringSchema, UrlSchema } from './common'

const B2BBaseSchema = z.object({
  amount: KesAmountSchema,
  partyA: NonEmptyStringSchema,
  partyB: NonEmptyStringSchema,
  remarks: NonEmptyStringSchema,
  queueTimeoutUrl: UrlSchema,
  resultUrl: UrlSchema,
  occasion: z.string().optional(),
})

export const B2BBuyGoodsRequestSchema = B2BBaseSchema.extend({
  commandId: z.literal('BusinessBuyGoods'),
  senderIdentifierType: z.union([z.literal('1'), z.literal('4')]),
  receiverIdentifierType: z.union([z.literal('2'), z.literal('4')]),
})

export const B2BPayBillRequestSchema = B2BBaseSchema.extend({
  commandId: z.literal('BusinessPayBill'),
  senderIdentifierType: z.literal('4'),
  receiverIdentifierType: z.literal('4'),
  accountReference: NonEmptyStringSchema,
})

export const B2BExpressCheckoutRequestSchema = z.object({
  primaryShortCode: NonEmptyStringSchema,
  receiverShortCode: NonEmptyStringSchema,
  amount: KesAmountSchema.min(1),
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
