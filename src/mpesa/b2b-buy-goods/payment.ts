/**
 * src/mpesa/b2b-buy-goods/payment.ts
 *
 * Initiates a Business Buy Goods payment via Safaricom Daraja.
 * Endpoint: POST /mpesa/b2b/v1/paymentrequest
 *
 * Strictly follows the Safaricom Daraja Business Buy Goods API documentation:
 *   - CommandID must be "BusinessBuyGoods"
 *   - SenderIdentifierType is always "4" (hardcoded per docs)
 *   - RecieverIdentifierType is always "4" (hardcoded per docs)
 *   - Amount is sent as a string per the JSON spec
 *   - AccountReference is truncated to max 13 characters per docs
 *   - Requester and Occassion are optional
 */

import { parseWithSchema } from '../../core/validation/zod-error'
import { B2BBuyGoodsRequestSchema, B2BBuyGoodsResponseSchema } from '../../schemas/b2b'
import { httpRequest, type DarajaHttpOptions, withDarajaHttp } from '../../utils/http'
import type { B2BBuyGoodsRequest, B2BBuyGoodsResponse } from './types'

/** Daraja Business Buy Goods endpoint — same as Pay Bill per docs */
const B2B_BUY_GOODS_ENDPOINT = '/mpesa/b2b/v1/paymentrequest'

/**
 * Per documentation: SenderIdentifierType and RecieverIdentifierType
 * must always be "4" (Organisation ShortCode). Not configurable.
 */
const IDENTIFIER_TYPE = '4' as const

/**
 * Initiates a Business Buy Goods payment request.
 *
 * Moves money from your MMF/Working account to the recipient's merchant account
 * (till number, merchant store number, or Merchant HO).
 * The sync response is acknowledgement only — the result arrives via resultUrl.
 *
 * @param baseUrl             - Daraja base URL (sandbox or production)
 * @param accessToken         - Valid OAuth Bearer token
 * @param securityCredential  - RSA-encrypted initiator password (base64)
 * @param initiatorName       - M-Pesa API operator username with B2B role
 * @param request             - Business Buy Goods request parameters
 * @returns                   Synchronous acknowledgement response from Daraja
 * @throws {PesafyError}      VALIDATION_ERROR for invalid input before HTTP call
 * @throws {PesafyError}      From httpRequest on network / API errors
 */
export async function initiateB2BBuyGoods(
  baseUrl: string,
  accessToken: string,
  securityCredential: string,
  initiatorName: string,
  request: B2BBuyGoodsRequest,
  http?: DarajaHttpOptions,
): Promise<B2BBuyGoodsResponse> {
  const validated = parseWithSchema(B2BBuyGoodsRequestSchema, request, 'B2B Buy Goods request')
  const amount = Math.round(validated.amount)

  // ── Build payload matching Daraja spec exactly ──────────────────────────────
  //
  // Field mapping (camelCase → Daraja PascalCase):
  //   commandId          → CommandID         ("BusinessBuyGoods")
  //   partyA             → PartyA            (string)
  //   partyB             → PartyB            (string)
  //   accountReference   → AccountReference  (string, max 13 chars per docs)
  //   requester          → Requester         (optional)
  //   remarks            → Remarks           (string)
  //   resultUrl          → ResultURL         (string)
  //   queueTimeOutUrl    → QueueTimeOutURL   (string)
  //   occasion           → Occassion         (optional, Daraja typo preserved)
  //   amount             → Amount            (string per JSON sample in docs)
  //
  // Hardcoded per docs:
  //   SenderIdentifierType   → "4"
  //   RecieverIdentifierType → "4"
  //
  const payload: Record<string, unknown> = {
    Initiator: initiatorName,
    SecurityCredential: securityCredential,
    CommandID: validated.commandId,
    SenderIdentifierType: IDENTIFIER_TYPE,
    RecieverIdentifierType: IDENTIFIER_TYPE,
    Amount: String(amount),
    PartyA: String(validated.partyA),
    PartyB: String(validated.partyB),
    AccountReference: validated.accountReference.slice(0, 13),
    Remarks: validated.remarks ?? 'Business Buy Goods',
    QueueTimeOutURL: validated.queueTimeOutUrl,
    ResultURL: validated.resultUrl,
  }

  if (validated.requester?.trim()) {
    payload['Requester'] = String(validated.requester)
  }

  if (validated.occasion?.trim()) {
    payload['Occassion'] = validated.occasion
  }

  const { data } = await httpRequest<B2BBuyGoodsResponse>(
    `${baseUrl}${B2B_BUY_GOODS_ENDPOINT}`,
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
    B2BBuyGoodsResponseSchema,
    data,
    'B2B Buy Goods response',
  ) as B2BBuyGoodsResponse
}
