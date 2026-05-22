import { z } from 'zod'
import { KesAmountSchema, NonEmptyStringSchema, UrlSchema } from './common'

export const C2BRegisterUrlRequestSchema = z.object({
  shortCode: NonEmptyStringSchema,
  responseType: z.enum(['Completed', 'Cancelled']),
  confirmationUrl: UrlSchema,
  validationUrl: UrlSchema,
  apiVersion: z.enum(['v1', 'v2']).optional(),
})

export const C2BBaseResponseSchema = z
  .object({
    OriginatorCoversationID: z.string(),
    ResponseCode: z.string(),
    ResponseDescription: z.string(),
  })
  .passthrough()

export const C2BRegisterUrlResponseSchema = C2BBaseResponseSchema

export const C2BSimulateResponseSchema = C2BBaseResponseSchema

export const C2BSimulateRequestSchema = z
  .object({
    shortCode: z.union([NonEmptyStringSchema, z.number()]),
    commandId: z.enum(['CustomerPayBillOnline', 'CustomerBuyGoodsOnline']),
    amount: KesAmountSchema,
    msisdn: z.union([NonEmptyStringSchema, z.number()]),
    billRefNumber: z.union([NonEmptyStringSchema, z.null()]).optional(),
    apiVersion: z.enum(['v1', 'v2']).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.commandId === 'CustomerPayBillOnline' && !data.billRefNumber?.trim()) {
      ctx.addIssue({
        code: 'custom',
        message: 'billRefNumber is required for CustomerPayBillOnline',
        path: ['billRefNumber'],
      })
    }
  })

export const C2BValidationWebhookSchema = z
  .object({
    TransactionType: z.string(),
    TransID: z.string(),
    TransTime: z.string(),
    TransAmount: z.union([z.string(), z.number()]),
    BusinessShortCode: z.string(),
    BillRefNumber: z.string().optional(),
    MSISDN: z.string(),
  })
  .passthrough()
