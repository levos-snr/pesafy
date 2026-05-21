import { z } from 'zod'
import { KesAmountSchema, NonEmptyStringSchema, UrlSchema } from './common'

export const C2BRegisterUrlRequestSchema = z.object({
  shortCode: NonEmptyStringSchema,
  responseType: z.enum(['Completed', 'Cancelled']),
  confirmationUrl: UrlSchema,
  validationUrl: UrlSchema,
})

export const C2BRegisterUrlResponseSchema = z
  .object({
    ResponseDescription: z.string(),
    ResponseCode: z.string().optional(),
  })
  .passthrough()

export const C2BSimulateRequestSchema = z.object({
  shortCode: NonEmptyStringSchema,
  commandId: z.enum(['CustomerPayBillOnline', 'CustomerBuyGoodsOnline']),
  amount: KesAmountSchema,
  msisdn: NonEmptyStringSchema,
  billRefNumber: NonEmptyStringSchema.optional(),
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
