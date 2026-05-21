import { z } from 'zod'

export const B2CResultWebhookSchema = z
  .object({
    Result: z.object({
      ResultType: z.number(),
      ResultCode: z.number(),
      ResultDesc: z.string(),
      OriginatorConversationID: z.string().optional(),
      ConversationID: z.string().optional(),
      TransactionID: z.string().optional(),
    }),
  })
  .passthrough()

export const C2BConfirmationWebhookSchema = z
  .object({
    TransID: z.string(),
    TransAmount: z.union([z.string(), z.number()]),
    MSISDN: z.string(),
    BusinessShortCode: z.string(),
  })
  .passthrough()
