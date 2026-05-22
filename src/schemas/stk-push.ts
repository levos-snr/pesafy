import { z } from 'zod'
import { NonEmptyStringSchema, UrlSchema } from './common'

export const TransactionTypeSchema = z.enum(['CustomerPayBillOnline', 'CustomerBuyGoodsOnline'])

export const StkPushRequestSchema = z.object({
  amount: z.number().finite({ message: 'amount must be a finite number (not NaN or Infinity)' }),
  phoneNumber: NonEmptyStringSchema,
  shortCode: NonEmptyStringSchema,
  passKey: NonEmptyStringSchema,
  callbackUrl: UrlSchema,
  accountReference: NonEmptyStringSchema,
  transactionDesc: NonEmptyStringSchema,
  transactionType: TransactionTypeSchema.optional(),
  partyB: z.string().optional(),
})

export const StkPushResponseSchema = z
  .object({
    MerchantRequestID: z.string(),
    CheckoutRequestID: z.string(),
    ResponseCode: z.string(),
    ResponseDescription: z.string(),
    CustomerMessage: z.string().optional(),
  })
  .passthrough()

export const StkQueryRequestSchema = z.object({
  checkoutRequestId: NonEmptyStringSchema,
  shortCode: NonEmptyStringSchema,
  passKey: NonEmptyStringSchema,
})

export const StkQueryResponseSchema = z
  .object({
    ResponseCode: z.string(),
    ResponseDescription: z.string(),
    MerchantRequestID: z.string().optional(),
    CheckoutRequestID: z.string().optional(),
    ResultCode: z.union([z.string(), z.number()]).optional(),
    ResultDesc: z.string().optional(),
  })
  .passthrough()

export const StkPushWebhookSchema = z.object({
  Body: z.object({
    stkCallback: z
      .object({
        MerchantRequestID: z.string(),
        CheckoutRequestID: z.string(),
        ResultCode: z.number(),
        ResultDesc: z.string(),
        CallbackMetadata: z
          .object({
            Item: z.array(
              z.object({
                Name: z.string(),
                Value: z.union([z.string(), z.number()]),
              }),
            ),
          })
          .optional(),
      })
      .passthrough(),
  }),
})

export type StkPushRequestInput = z.infer<typeof StkPushRequestSchema>
export type StkPushResponseOutput = z.infer<typeof StkPushResponseSchema>
