/**
 * src/mpesa/b2c/payment.ts
 *
 * Initiates a B2C Account Top Up via Safaricom Daraja.
 * Endpoint: POST /mpesa/b2b/v1/paymentrequest
 *
 * Strictly follows the Safaricom Daraja B2C Account Top Up API documentation:
 *   - CommandID must be "BusinessPayToBulk"
 *   - SenderIdentifierType is always "4" (hardcoded per docs)
 *   - RecieverIdentifierType is always "4" (hardcoded per docs)
 *   - Amount is sent as a string per the JSON spec
 *   - Requester is optional
 */

import { parseWithSchema } from '../../core/validation/zod-error'
import { B2CRequestSchema, B2CResponseSchema } from '../../schemas/b2c'
import { httpRequest, type DarajaHttpOptions, withDarajaHttp } from '../../utils/http'
import type { B2CRequest, B2CResponse } from './types'

/** The only endpoint documented for this API */
const B2C_ENDPOINT = '/mpesa/b2b/v1/paymentrequest'

/**
 * Per documentation: SenderIdentifierType and RecieverIdentifierType
 * must always be "4" (Organisation ShortCode). Not configurable.
 */
const IDENTIFIER_TYPE = '4' as const

/**
 * Initiates a B2C Account Top Up payment request.
 *
 * @param baseUrl         - Daraja base URL (sandbox or production)
 * @param accessToken     - Valid OAuth Bearer token
 * @param securityCredential - RSA-encrypted initiator password (base64)
 * @param initiatorName   - M-Pesa API operator username with B2B role
 * @param request         - B2C top-up request parameters
 * @returns               Synchronous acknowledgement response from Daraja
 * @throws {PesafyError}  VALIDATION_ERROR for invalid input before HTTP call
 * @throws {PesafyError}  From httpRequest on network / API errors
 */
export async function initiateB2CPayment(
  baseUrl: string,
  accessToken: string,
  securityCredential: string,
  initiatorName: string,
  request: B2CRequest,
  http?: DarajaHttpOptions,
): Promise<B2CResponse> {
  const validated = parseWithSchema(B2CRequestSchema, request, 'B2C request')
  const amount = Math.round(validated.amount)

  // ── Build payload matching Daraja spec exactly ──────────────────────────────
  //
  // Field mapping (camelCase → Daraja PascalCase):
  //   commandId          → CommandID         ("BusinessPayToBulk")
  //   partyA             → PartyA            (string)
  //   partyB             → PartyB            (string)
  //   accountReference   → AccountReference  (string)
  //   requester          → Requester         (string, omitted if not provided)
  //   remarks            → Remarks           (string)
  //   resultUrl          → ResultURL         (string)
  //   queueTimeOutUrl    → QueueTimeOutURL   (string)
  //   amount             → Amount            (string per JSON sample in docs)
  //
  // Hardcoded per docs:
  //   SenderIdentifierType   → "4"
  //   RecieverIdentifierType → "4"

  const payload: Record<string, unknown> = {
    Initiator: initiatorName,
    SecurityCredential: securityCredential,
    CommandID: validated.commandId,
    SenderIdentifierType: IDENTIFIER_TYPE,
    RecieverIdentifierType: IDENTIFIER_TYPE,
    Amount: String(amount),
    PartyA: String(validated.partyA),
    PartyB: String(validated.partyB),
    AccountReference: validated.accountReference,
    Remarks: validated.remarks ?? 'B2C Account Top Up',
    QueueTimeOutURL: validated.queueTimeOutUrl,
    ResultURL: validated.resultUrl,
  }

  if (validated.requester?.trim()) {
    payload['Requester'] = String(validated.requester)
  }

  const { data } = await httpRequest<B2CResponse>(
    `${baseUrl}${B2C_ENDPOINT}`,
    withDarajaHttp(
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: payload,
      },
      http,
    ),
  )

  return parseWithSchema(B2CResponseSchema, data, 'B2C response') as B2CResponse
}
