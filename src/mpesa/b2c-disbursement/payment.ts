/**
 * src/mpesa/b2c-disbursement/payment.ts
 *
 * Initiates a B2C Disbursement payment (Salary / Cashback / Promotion).
 * Endpoint: POST /mpesa/b2c/v3/paymentrequest
 */

import { generateOriginatorConversationId } from '../../core/idempotency'
import { parseWithSchema } from '../../core/validation/zod-error'
import { B2CDisbursementRequestSchema, B2CDisbursementResponseSchema } from '../../schemas/b2c'
import { createError } from '../../utils/errors'
import { httpRequest, type DarajaHttpOptions, withDarajaHttp } from '../../utils/http'
import type { B2CDisbursementRequest, B2CDisbursementResponse } from './types'

const B2C_DISBURSEMENT_ENDPOINT = '/mpesa/b2c/v3/paymentrequest'

const VALID_COMMAND_IDS = new Set(['BusinessPayment', 'SalaryPayment', 'PromotionPayment'])

/**
 * Initiates a B2C disbursement payment request.
 *
 * @param baseUrl              - Daraja base URL (sandbox or production)
 * @param accessToken          - Valid OAuth Bearer token
 * @param securityCredential   - RSA-encrypted initiator password (base64)
 * @param initiatorName        - M-Pesa API operator username
 * @param request              - B2C disbursement request parameters
 */
export async function initiateB2CDisbursement(
  baseUrl: string,
  accessToken: string,
  securityCredential: string,
  initiatorName: string,
  request: B2CDisbursementRequest,
  http?: DarajaHttpOptions,
): Promise<B2CDisbursementResponse> {
  const originatorConversationId =
    request.originatorConversationId?.trim() || generateOriginatorConversationId()
  const validated = parseWithSchema(
    B2CDisbursementRequestSchema,
    { ...request, originatorConversationId },
    'B2C Disbursement request',
  )

  // ── Validate CommandID ──────────────────────────────────────────────────────
  if (!validated.commandId || !VALID_COMMAND_IDS.has(validated.commandId)) {
    throw createError({
      code: 'VALIDATION_ERROR',
      message:
        `commandId must be one of: BusinessPayment, SalaryPayment, PromotionPayment. ` +
        `Got "${validated.commandId}".`,
    })
  }

  // ── Validate amount ─────────────────────────────────────────────────────────
  const amount = Math.round(validated.amount)
  if (!Number.isFinite(amount) || amount < 10) {
    throw createError({
      code: 'VALIDATION_ERROR',
      message: `amount must be ≥ 10 KES (got ${validated.amount} which rounds to ${amount}).`,
    })
  }

  // ── Validate required string fields ────────────────────────────────────────
  if (!validated.partyA?.trim()) {
    throw createError({
      code: 'VALIDATION_ERROR',
      message: 'partyA is required — the sending organisation shortcode.',
    })
  }

  if (!validated.partyB?.trim()) {
    throw createError({
      code: 'VALIDATION_ERROR',
      message: 'partyB is required — the receiving customer MSISDN (2547XXXXXXXX).',
    })
  }

  if (!validated.remarks?.trim()) {
    throw createError({
      code: 'VALIDATION_ERROR',
      message: 'remarks is required (2–100 characters).',
    })
  }

  if (!validated.resultUrl?.trim()) {
    throw createError({
      code: 'VALIDATION_ERROR',
      message: 'resultUrl is required — Safaricom POSTs the async result here.',
    })
  }

  if (!validated.queueTimeOutUrl?.trim()) {
    throw createError({
      code: 'VALIDATION_ERROR',
      message: 'queueTimeOutUrl is required — Safaricom calls this on request timeout.',
    })
  }

  // ── Build payload ───────────────────────────────────────────────────────────
  const payload: Record<string, unknown> = {
    OriginatorConversationID: originatorConversationId,
    InitiatorName: initiatorName,
    SecurityCredential: securityCredential,
    CommandID: validated.commandId,
    Amount: amount,
    PartyA: String(validated.partyA),
    PartyB: String(validated.partyB),
    Remarks: validated.remarks,
    QueueTimeOutURL: validated.queueTimeOutUrl,
    ResultURL: validated.resultUrl,
  }

  // Occassion is optional (sic — Daraja typo preserved)
  if (validated.occasion?.trim()) {
    payload['Occassion'] = validated.occasion
  }

  const { data } = await httpRequest<B2CDisbursementResponse>(
    `${baseUrl}${B2C_DISBURSEMENT_ENDPOINT}`,
    withDarajaHttp(
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: payload,
      },
      http,
    ),
  )

  return parseWithSchema(B2CDisbursementResponseSchema, data, 'B2C Disbursement response')
}
