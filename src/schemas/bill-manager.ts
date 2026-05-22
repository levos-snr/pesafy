import { z } from 'zod'
import { KesAmountSchema, NonEmptyStringSchema, UrlSchema } from './common'

const SendRemindersSchema = z.enum(['0', '1'])

export const BillManagerOptInRequestSchema = z.object({
  shortcode: NonEmptyStringSchema,
  email: NonEmptyStringSchema,
  officialContact: NonEmptyStringSchema,
  sendReminders: SendRemindersSchema,
  logo: z.string().optional(),
  callbackUrl: UrlSchema,
})

export const BillManagerOptInResponseSchema = z
  .object({
    app_key: z.string().optional(),
    resmsg: z.string(),
    rescode: z.string(),
  })
  .passthrough()

export const BillManagerUpdateOptInRequestSchema = BillManagerOptInRequestSchema
export const BillManagerUpdateOptInResponseSchema = z
  .object({
    resmsg: z.string(),
    rescode: z.string(),
  })
  .passthrough()

export const BillManagerInvoiceItemSchema = z.object({
  itemName: NonEmptyStringSchema,
  amount: KesAmountSchema,
})

export const BillManagerSingleInvoiceRequestSchema = z.object({
  externalReference: NonEmptyStringSchema,
  billedFullName: NonEmptyStringSchema,
  billedPhoneNumber: NonEmptyStringSchema,
  billedPeriod: NonEmptyStringSchema,
  invoiceName: NonEmptyStringSchema,
  dueDate: NonEmptyStringSchema,
  accountReference: NonEmptyStringSchema,
  amount: KesAmountSchema,
  invoiceItems: z.array(BillManagerInvoiceItemSchema).optional(),
})

export const BillManagerSingleInvoiceResponseSchema = z
  .object({
    Status_Message: z.string().optional(),
    resmsg: z.string(),
    rescode: z.string(),
  })
  .passthrough()

export const BillManagerBulkInvoiceRequestSchema = z.object({
  invoices: z.array(BillManagerSingleInvoiceRequestSchema).min(1).max(1000),
})

export const BillManagerBulkInvoiceResponseSchema = z
  .object({
    Status_Message: z.string().optional(),
    resmsg: z.string(),
    rescode: z.string(),
  })
  .passthrough()

export const BillManagerCancelInvoiceRequestSchema = z.object({
  externalReference: NonEmptyStringSchema,
})

export const BillManagerCancelInvoiceResponseSchema = z
  .object({
    Status_Message: z.string().optional(),
    resmsg: z.string(),
    rescode: z.string(),
    errors: z.array(z.unknown()).optional(),
  })
  .passthrough()

export const BillManagerCancelBulkInvoiceRequestSchema = z.object({
  externalReferences: z.array(NonEmptyStringSchema).min(1),
})

export const BillManagerCancelBulkInvoiceResponseSchema = z
  .object({
    Status_Message: z.string().optional(),
    resmsg: z.string(),
    rescode: z.string(),
    errors: z.array(z.unknown()).optional(),
  })
  .passthrough()

export const BillManagerReconciliationRequestSchema = z.object({
  paymentDate: NonEmptyStringSchema,
  paidAmount: NonEmptyStringSchema,
  accountReference: NonEmptyStringSchema,
  transactionId: NonEmptyStringSchema,
  phoneNumber: NonEmptyStringSchema,
  fullName: NonEmptyStringSchema,
  invoiceName: NonEmptyStringSchema,
  externalReference: NonEmptyStringSchema,
})

export const BillManagerReconciliationResponseSchema = z
  .object({
    resmsg: z.string(),
    rescode: z.string(),
  })
  .passthrough()
