/**
 * src/mpesa/reversal/request.ts
 *
 * Transaction Reversal — reverses a completed M-PESA C2B transaction.
 *
 * API: POST /mpesa/reversal/v1/request
 *
 * ASYNCHRONOUS: The synchronous response is acknowledgement only.
 * The actual reversal result is POSTed to your ResultURL after processing.
 *
 * Per Daraja docs:
 *   - CommandID is always "TransactionReversal"
 *   - RecieverIdentifierType is always "11" (Organisation ShortCode for reversals)
 *   - Amount is sent as a string per the Daraja sample payload
 *   - Remarks must be 2–100 characters
 *   - Cannot be used for B2C reversals (those are done on the M-PESA portal)
 *
 * Required org portal role: "Org Reversals Initiator"
 */

import { parseWithSchema } from '../../core/validation/zod-error'
import { ReversalRequestSchema, ReversalResponseSchema } from '../../schemas/async-apis'
import { httpRequest, type DarajaHttpOptions, withDarajaHttp } from '../../utils/http'
import {
  REVERSAL_COMMAND_ID,
  REVERSAL_RECEIVER_IDENTIFIER_TYPE,
  type ReversalRequest,
  type ReversalResponse,
} from './types'

export async function requestReversal(
  baseUrl: string,
  accessToken: string,
  securityCredential: string,
  initiatorName: string,
  request: ReversalRequest,
  http?: DarajaHttpOptions,
): Promise<ReversalResponse> {
  const validated = parseWithSchema(ReversalRequestSchema, request, 'Reversal request')
  const amount = Math.round(validated.amount)
  const remarks = validated.remarks ?? 'Transaction Reversal'

  const payload: Record<string, unknown> = {
    Initiator: initiatorName,
    SecurityCredential: securityCredential,
    CommandID: REVERSAL_COMMAND_ID,
    TransactionID: validated.transactionId,
    Amount: String(amount),
    ReceiverParty: String(validated.receiverParty),
    RecieverIdentifierType: REVERSAL_RECEIVER_IDENTIFIER_TYPE,
    ResultURL: validated.resultUrl,
    QueueTimeOutURL: validated.queueTimeOutUrl,
    Remarks: remarks,
  }

  if (validated.occasion !== undefined && validated.occasion !== null) {
    payload['Occasion'] = validated.occasion
  }

  const { data } = await httpRequest<ReversalResponse>(
    `${baseUrl}/mpesa/reversal/v1/request`,
    withDarajaHttp(
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: payload,
      },
      http,
    ),
  )

  return parseWithSchema(ReversalResponseSchema, data, 'Reversal response') as ReversalResponse
}
