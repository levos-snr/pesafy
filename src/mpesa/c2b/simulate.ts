/**
 * src/mpesa/c2b/simulate.ts
 *
 * C2B Simulate implementation (Sandbox ONLY).
 * Strictly aligned with Safaricom Daraja C2B API documentation.
 *
 * Per docs: "NB: Simulation is not supported on production."
 *
 * Endpoint (v2, sandbox only):
 *   POST https://sandbox.safaricom.co.ke/mpesa/c2b/v2/simulate
 */

import { parseWithSchema } from '../../core/validation/zod-error'
import { C2BSimulateRequestSchema, C2BSimulateResponseSchema } from '../../schemas/c2b'
import { createError } from '../../utils/errors'
import { httpRequest, type DarajaHttpOptions, withDarajaHttp } from '../../utils/http'
import type { C2BApiVersion, C2BSimulateRequest, C2BSimulateResponse } from './types'

/**
 * Simulates a C2B customer payment. SANDBOX ONLY.
 *
 * Daraja payload shape:
 * {
 *   "ShortCode":     600984,                   ← numeric
 *   "CommandID":     "CustomerPayBillOnline",
 *   "Amount":        1,                        ← numeric, whole number ≥ 1
 *   "Msisdn":        254708374149,             ← numeric
 *   "BillRefNumber": "AccountRef"              ← Paybill only; OMIT for BuyGoods
 * }
 *
 * CRITICAL — BillRefNumber handling (per docs):
 *   "Account reference for Customer paybills and null for customer buy goods"
 *   We omit the key entirely for BuyGoods (not null, not "") because Daraja
 *   validates field presence and rejects even null/empty values for Buy Goods.
 *
 * @param baseUrl     - Must be the sandbox base URL
 * @param accessToken - Valid OAuth bearer token from Authorization API
 * @param request     - Simulation parameters
 * @returns           - Daraja simulate response (ResponseCode "0" = accepted)
 */
export async function simulateC2B(
  baseUrl: string,
  accessToken: string,
  request: C2BSimulateRequest,
  http?: DarajaHttpOptions,
): Promise<C2BSimulateResponse> {
  const validated = parseWithSchema(C2BSimulateRequestSchema, request, 'C2B Simulate request')

  if (!baseUrl.includes('sandbox')) {
    throw createError({
      code: 'VALIDATION_ERROR',
      message:
        'C2B simulate is only available in the Sandbox environment (per Daraja docs). ' +
        'In production, customers initiate payments directly via M-PESA App, USSD, or SIM Toolkit.',
    })
  }

  const amount = Math.round(validated.amount)
  const isBuyGoods = validated.commandId === 'CustomerBuyGoodsOnline'
  const version: C2BApiVersion = validated.apiVersion ?? 'v2'

  // ── Build payload ───────────────────────────────────────────────────────────
  //
  // ShortCode and Msisdn are sent as numbers per Daraja docs.
  // BillRefNumber is ONLY included for CustomerPayBillOnline.
  // For CustomerBuyGoodsOnline the key must be absent from the payload.
  //
  const payload: Record<string, unknown> = {
    ShortCode: Number(validated.shortCode),
    CommandID: validated.commandId,
    Amount: amount,
    Msisdn: Number(validated.msisdn),
  }

  if (!isBuyGoods) {
    payload['BillRefNumber'] = validated.billRefNumber!.trim()
  }

  const { data } = await httpRequest<C2BSimulateResponse>(
    `${baseUrl}/mpesa/c2b/${version}/simulate`,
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
    C2BSimulateResponseSchema,
    data,
    'C2B Simulate response',
  ) as C2BSimulateResponse
}
