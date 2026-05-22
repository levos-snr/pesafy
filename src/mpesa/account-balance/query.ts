// 📁 PATH: src/mpesa/account-balance/query.ts

/**
 * Account Balance Query — checks the balance of an M-PESA shortcode.
 *
 * API: POST /mpesa/accountbalance/v1/query
 *
 * This is ASYNCHRONOUS. The sync response only confirms receipt.
 * Balance data arrives via POST to your ResultURL.
 *
 * Required org portal role: "Balance Query ORG API" (Account Balance ORG API initiator)
 *
 * Ref: https://sandbox.safaricom.co.ke/mpesa/accountbalance/v1/query
 */

import { parseWithSchema } from '../../core/validation/zod-error'
import { AccountBalanceRequestSchema, AccountBalanceResponseSchema } from '../../schemas/async-apis'
import { httpRequest, type DarajaHttpOptions, withDarajaHttp } from '../../utils/http'
import type { AccountBalanceRequest, AccountBalanceResponse } from './types'

export async function queryAccountBalance(
  baseUrl: string,
  accessToken: string,
  securityCredential: string,
  initiatorName: string,
  request: AccountBalanceRequest,
  http?: DarajaHttpOptions,
): Promise<AccountBalanceResponse> {
  const validated = parseWithSchema(AccountBalanceRequestSchema, request, 'Account Balance request')

  const payload = {
    Initiator: initiatorName,
    SecurityCredential: securityCredential,
    CommandID: 'AccountBalance',
    PartyA: String(validated.partyA.trim()),
    IdentifierType: validated.identifierType,
    ResultURL: validated.resultUrl,
    QueueTimeOutURL: validated.queueTimeOutUrl,
    Remarks: validated.remarks ?? 'Account Balance Query',
  }

  const { data } = await httpRequest<AccountBalanceResponse>(
    `${baseUrl}/mpesa/accountbalance/v1/query`,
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
    AccountBalanceResponseSchema,
    data,
    'Account Balance response',
  ) as AccountBalanceResponse
}
