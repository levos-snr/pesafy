// src/mpesa/tax-remittance/remit-tax.ts

import { parseWithSchema } from '../../core/validation/zod-error'
import { TaxRemittanceRequestSchema, TaxRemittanceResponseSchema } from '../../schemas/async-apis'
import { httpRequest, type DarajaHttpOptions, withDarajaHttp } from '../../utils/http'
import type { TaxRemittanceRequest, TaxRemittanceResponse } from './types'

/** KRA's M-PESA shortcode — the only allowed PartyB for tax remittance */
export const KRA_SHORTCODE = '572572'

/** The only CommandID accepted by the Tax Remittance API */
export const TAX_COMMAND_ID = 'PayTaxToKRA'

/**
 * Remits tax to Kenya Revenue Authority (KRA) via M-PESA.
 *
 * Endpoint: POST /mpesa/b2b/v1/remittax
 *
 * @param baseUrl            - Daraja base URL (sandbox or production)
 * @param accessToken        - Valid OAuth bearer token
 * @param securityCredential - RSA-encrypted initiator password (base64)
 * @param initiatorName      - M-PESA org portal API operator username
 * @param request            - Tax remittance parameters
 * @returns                  - Daraja synchronous acknowledgement response
 *
 * @example
 * const response = await remitTax(
 *   'https://sandbox.safaricom.co.ke',
 *   accessToken,
 *   securityCredential,
 *   'TaxPayer',
 *   {
 *     amount:           239,
 *     partyA:           '888880',
 *     accountReference: '353353',
 *     resultUrl:        'https://mydomain.com/b2b/remittax/result/',
 *     queueTimeOutUrl:  'https://mydomain.com/b2b/remittax/queue/',
 *   },
 * )
 */
export async function remitTax(
  baseUrl: string,
  accessToken: string,
  securityCredential: string,
  initiatorName: string,
  request: TaxRemittanceRequest,
  http?: DarajaHttpOptions,
): Promise<TaxRemittanceResponse> {
  const validated = parseWithSchema(TaxRemittanceRequestSchema, request, 'Tax Remittance request')
  const amount = Math.round(validated.amount)

  // ── Build payload matching Daraja spec exactly ──────────────────────────────
  //
  // Fixed values per Daraja Tax Remittance docs:
  //   CommandID:              "PayTaxToKRA" — only valid value
  //   SenderIdentifierType:   "4"           — Organisation ShortCode (only allowed)
  //   RecieverIdentifierType: "4"           — Organisation ShortCode (only allowed)
  //   PartyB:                 "572572"      — KRA shortcode (only allowed)

  const payload = {
    Initiator: initiatorName,
    SecurityCredential: securityCredential,
    CommandID: TAX_COMMAND_ID,
    SenderIdentifierType: '4',
    RecieverIdentifierType: '4',
    Amount: String(amount),
    PartyA: String(validated.partyA),
    PartyB: validated.partyB ?? KRA_SHORTCODE,
    AccountReference: validated.accountReference,
    Remarks: validated.remarks ?? 'Tax Remittance',
    QueueTimeOutURL: validated.queueTimeOutUrl,
    ResultURL: validated.resultUrl,
  }

  const { data } = await httpRequest<TaxRemittanceResponse>(
    `${baseUrl}/mpesa/b2b/v1/remittax`,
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
    TaxRemittanceResponseSchema,
    data,
    'Tax Remittance response',
  ) as TaxRemittanceResponse
}
