import { z } from 'zod'

export const EnvironmentSchema = z.enum(['sandbox', 'production'])

export const MsisdnSchema = z
  .string()
  .min(10)
  .regex(/^254\d{9}$/, 'Must be Safaricom format 2547XXXXXXXX')

export const KesAmountSchema = z
  .number()
  .finite()
  .positive()
  .refine((n) => Math.round(n) >= 1, {
    message: 'amount must round to at least 1 KES',
  })

export const NonEmptyStringSchema = z.string().trim().min(1)

export const UrlSchema = z.string().url()

export const DarajaErrorResponseSchema = z
  .object({
    errorMessage: z.string().optional(),
    ResponseDescription: z.string().optional(),
    resultDesc: z.string().optional(),
    requestId: z.string().optional(),
  })
  .passthrough()
