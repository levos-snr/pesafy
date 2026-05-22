// src/mpesa/transaction-status/query.ts

/**
 * Transaction Status Query implementation
 *
 * API: POST /mpesa/transactionstatus/v1/query
 *
 * This is ASYNCHRONOUS. The synchronous response only acknowledges receipt.
 * Final results arrive via POST to your ResultURL.
 *
 * Required M-PESA org portal role: "Transaction Status query ORG API"
 *
 * Reconciliation options (at least one required):
 *   - transactionId          — M-Pesa Receipt Number (e.g. "NEF61H8J60")
 *   - originalConversationId — OriginatorConversationID from the original call
 */

import { parseWithSchema } from '../../core/validation/zod-error'
import {
  TransactionStatusRequestSchema,
  TransactionStatusResponseSchema,
} from '../../schemas/async-apis'
import { httpRequest, type DarajaHttpOptions, withDarajaHttp } from '../../utils/http'
import type { TransactionStatusRequest, TransactionStatusResponse } from './types'

export async function queryTransactionStatus(
  baseUrl: string,
  token: string,
  securityCredential: string,
  initiator: string,
  request: TransactionStatusRequest,
  http?: DarajaHttpOptions,
): Promise<TransactionStatusResponse> {
  const validated = parseWithSchema(
    TransactionStatusRequestSchema,
    request,
    'Transaction Status request',
  )

  const payload: Record<string, string> = {
    Initiator: initiator,
    SecurityCredential: securityCredential,
    CommandID: validated.commandId ?? 'TransactionStatusQuery',
    TransactionID: validated.transactionId ?? '',
    OriginalConversationID: validated.originalConversationId ?? '',
    PartyA: validated.partyA,
    IdentifierType: validated.identifierType,
    ResultURL: validated.resultUrl,
    QueueTimeOutURL: validated.queueTimeOutUrl,
    Remarks: validated.remarks ?? 'Transaction Status Query',
    Occasion: validated.occasion ?? '',
  }

  const { data } = await httpRequest<TransactionStatusResponse>(
    `${baseUrl}/mpesa/transactionstatus/v1/query`,
    withDarajaHttp(
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: payload,
      },
      http,
    ),
  )

  return parseWithSchema(
    TransactionStatusResponseSchema,
    data,
    'Transaction Status response',
  ) as TransactionStatusResponse
}
