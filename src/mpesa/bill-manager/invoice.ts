// src/mpesa/bill-manager/invoice.ts

/**
 * src/mpesa/bill-manager/invoice.ts
 *
 * Bill Manager — opt-in, invoice creation/cancellation, and payment reconciliation.
 *
 * Strictly aligned with Safaricom Daraja Bill Manager API documentation.
 *
 * APIs:
 *   POST /v1/billmanager-invoice/optin                 — Opt-in shortcode
 *   POST /v1/billmanager-invoice/change-optin-details  — Update opt-in details
 *   POST /v1/billmanager-invoice/single-invoicing      — Send a single invoice
 *   POST /v1/billmanager-invoice/bulk-invoicing        — Send bulk invoices (up to 1000)
 *   POST /v1/billmanager-invoice/cancel-single-invoice — Cancel a single invoice
 *   POST /v1/billmanager-invoice/cancel-bulk-invoices  — Cancel multiple invoices
 *   POST /v1/billmanager-invoice/reconciliation        — Acknowledge a payment
 */

import { parseWithSchema } from '../../core/validation/zod-error'
import {
  BillManagerBulkInvoiceRequestSchema,
  BillManagerBulkInvoiceResponseSchema,
  BillManagerCancelBulkInvoiceRequestSchema,
  BillManagerCancelBulkInvoiceResponseSchema,
  BillManagerCancelInvoiceRequestSchema,
  BillManagerCancelInvoiceResponseSchema,
  BillManagerOptInRequestSchema,
  BillManagerOptInResponseSchema,
  BillManagerReconciliationRequestSchema,
  BillManagerReconciliationResponseSchema,
  BillManagerSingleInvoiceRequestSchema,
  BillManagerSingleInvoiceResponseSchema,
  BillManagerUpdateOptInRequestSchema,
  BillManagerUpdateOptInResponseSchema,
} from '../../schemas/bill-manager'
import { httpRequest, type DarajaHttpOptions, withDarajaHttp } from '../../utils/http'
import type {
  BillManagerBulkInvoiceRequest,
  BillManagerBulkInvoiceResponse,
  BillManagerCancelBulkInvoiceRequest,
  BillManagerCancelBulkInvoiceResponse,
  BillManagerCancelInvoiceRequest,
  BillManagerCancelInvoiceResponse,
  BillManagerOptInRequest,
  BillManagerOptInResponse,
  BillManagerReconciliationRequest,
  BillManagerReconciliationResponse,
  BillManagerSingleInvoiceRequest,
  BillManagerSingleInvoiceResponse,
  BillManagerUpdateOptInRequest,
  BillManagerUpdateOptInResponse,
} from './types'

export async function billManagerOptIn(
  baseUrl: string,
  accessToken: string,
  request: BillManagerOptInRequest,
  http?: DarajaHttpOptions,
): Promise<BillManagerOptInResponse> {
  const validated = parseWithSchema(
    BillManagerOptInRequestSchema,
    request,
    'Bill Manager opt-in request',
  )

  const payload: Record<string, unknown> = {
    shortcode: validated.shortcode,
    email: validated.email,
    officialContact: validated.officialContact,
    sendReminders: validated.sendReminders,
    logo: validated.logo ?? '',
    callbackurl: validated.callbackUrl,
  }

  const { data } = await httpRequest<BillManagerOptInResponse>(
    `${baseUrl}/v1/billmanager-invoice/optin`,
    withDarajaHttp(
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: payload,
      },
      http,
    ),
  )
  return parseWithSchema(
    BillManagerOptInResponseSchema,
    data,
    'Bill Manager opt-in response',
  ) as BillManagerOptInResponse
}

export async function updateOptIn(
  baseUrl: string,
  accessToken: string,
  request: BillManagerUpdateOptInRequest,
  http?: DarajaHttpOptions,
): Promise<BillManagerUpdateOptInResponse> {
  const validated = parseWithSchema(
    BillManagerUpdateOptInRequestSchema,
    request,
    'Bill Manager update opt-in request',
  )

  const payload: Record<string, unknown> = {
    shortcode: validated.shortcode,
    email: validated.email,
    officialContact: validated.officialContact,
    sendReminders: validated.sendReminders,
    logo: validated.logo ?? '',
    callbackurl: validated.callbackUrl,
  }

  const { data } = await httpRequest<BillManagerUpdateOptInResponse>(
    `${baseUrl}/v1/billmanager-invoice/change-optin-details`,
    withDarajaHttp(
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: payload,
      },
      http,
    ),
  )
  return parseWithSchema(
    BillManagerUpdateOptInResponseSchema,
    data,
    'Bill Manager update opt-in response',
  ) as BillManagerUpdateOptInResponse
}

export async function sendSingleInvoice(
  baseUrl: string,
  accessToken: string,
  request: BillManagerSingleInvoiceRequest,
  http?: DarajaHttpOptions,
): Promise<BillManagerSingleInvoiceResponse> {
  const validated = parseWithSchema(
    BillManagerSingleInvoiceRequestSchema,
    request,
    'Bill Manager single invoice request',
  )
  const amount = Math.round(validated.amount)

  const payload: Record<string, unknown> = {
    externalReference: validated.externalReference,
    billedFullName: validated.billedFullName,
    billedPhoneNumber: validated.billedPhoneNumber,
    billedPeriod: validated.billedPeriod,
    invoiceName: validated.invoiceName,
    dueDate: validated.dueDate,
    accountReference: validated.accountReference,
    amount: String(amount),
    invoiceItems:
      validated.invoiceItems?.map((i) => ({
        itemName: i.itemName,
        amount: String(Math.round(i.amount)),
      })) ?? [],
  }

  const { data } = await httpRequest<BillManagerSingleInvoiceResponse>(
    `${baseUrl}/v1/billmanager-invoice/single-invoicing`,
    withDarajaHttp(
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: payload,
      },
      http,
    ),
  )
  return parseWithSchema(
    BillManagerSingleInvoiceResponseSchema,
    data,
    'Bill Manager single invoice response',
  ) as BillManagerSingleInvoiceResponse
}

export async function sendBulkInvoices(
  baseUrl: string,
  accessToken: string,
  request: BillManagerBulkInvoiceRequest,
  http?: DarajaHttpOptions,
): Promise<BillManagerBulkInvoiceResponse> {
  const validated = parseWithSchema(
    BillManagerBulkInvoiceRequestSchema,
    request,
    'Bill Manager bulk invoice request',
  )

  const payload = validated.invoices.map((inv) => ({
    externalReference: inv.externalReference,
    billedFullName: inv.billedFullName,
    billedPhoneNumber: inv.billedPhoneNumber,
    billedPeriod: inv.billedPeriod,
    invoiceName: inv.invoiceName,
    dueDate: inv.dueDate,
    accountReference: inv.accountReference,
    amount: String(Math.round(inv.amount)),
    invoiceItems:
      inv.invoiceItems?.map((item) => ({
        itemName: item.itemName,
        amount: String(Math.round(item.amount)),
      })) ?? [],
  }))

  const { data } = await httpRequest<BillManagerBulkInvoiceResponse>(
    `${baseUrl}/v1/billmanager-invoice/bulk-invoicing`,
    withDarajaHttp(
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: payload,
      },
      http,
    ),
  )
  return parseWithSchema(
    BillManagerBulkInvoiceResponseSchema,
    data,
    'Bill Manager bulk invoice response',
  ) as BillManagerBulkInvoiceResponse
}

export async function cancelInvoice(
  baseUrl: string,
  accessToken: string,
  request: BillManagerCancelInvoiceRequest,
  http?: DarajaHttpOptions,
): Promise<BillManagerCancelInvoiceResponse> {
  const validated = parseWithSchema(
    BillManagerCancelInvoiceRequestSchema,
    request,
    'Bill Manager cancel invoice request',
  )

  const { data } = await httpRequest<BillManagerCancelInvoiceResponse>(
    `${baseUrl}/v1/billmanager-invoice/cancel-single-invoice`,
    withDarajaHttp(
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: { externalReference: validated.externalReference },
      },
      http,
    ),
  )
  return parseWithSchema(
    BillManagerCancelInvoiceResponseSchema,
    data,
    'Bill Manager cancel invoice response',
  ) as BillManagerCancelInvoiceResponse
}

export async function cancelBulkInvoices(
  baseUrl: string,
  accessToken: string,
  request: BillManagerCancelBulkInvoiceRequest,
  http?: DarajaHttpOptions,
): Promise<BillManagerCancelBulkInvoiceResponse> {
  const validated = parseWithSchema(
    BillManagerCancelBulkInvoiceRequestSchema,
    request,
    'Bill Manager cancel bulk invoices request',
  )

  const payload = validated.externalReferences.map((ref) => ({ externalReference: ref }))

  const { data } = await httpRequest<BillManagerCancelBulkInvoiceResponse>(
    `${baseUrl}/v1/billmanager-invoice/cancel-bulk-invoices`,
    withDarajaHttp(
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: payload,
      },
      http,
    ),
  )
  return parseWithSchema(
    BillManagerCancelBulkInvoiceResponseSchema,
    data,
    'Bill Manager cancel bulk invoices response',
  ) as BillManagerCancelBulkInvoiceResponse
}

export async function reconcilePayment(
  baseUrl: string,
  accessToken: string,
  request: BillManagerReconciliationRequest,
  http?: DarajaHttpOptions,
): Promise<BillManagerReconciliationResponse> {
  const validated = parseWithSchema(
    BillManagerReconciliationRequestSchema,
    request,
    'Bill Manager reconciliation request',
  )

  const payload: Record<string, unknown> = {
    paymentDate: validated.paymentDate,
    paidAmount: validated.paidAmount,
    accountReference: validated.accountReference,
    transactionId: validated.transactionId,
    phoneNumber: validated.phoneNumber,
    fullName: validated.fullName,
    invoiceName: validated.invoiceName,
    externalReference: validated.externalReference,
  }

  const { data } = await httpRequest<BillManagerReconciliationResponse>(
    `${baseUrl}/v1/billmanager-invoice/reconciliation`,
    withDarajaHttp(
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: payload,
      },
      http,
    ),
  )
  return parseWithSchema(
    BillManagerReconciliationResponseSchema,
    data,
    'Bill Manager reconciliation response',
  ) as BillManagerReconciliationResponse
}
