// src/mpesa/stk-push/stk-query.ts

import { parseWithSchema } from '../../core/validation/zod-error'
import { StkQueryRequestSchema, StkQueryResponseSchema } from '../../schemas/stk-push'
import { httpRequest, type DarajaHttpOptions, withDarajaHttp } from '../../utils/http'
import type { StkQueryRequest, StkQueryResponse } from './types'
import { getStkPushPassword, getTimestamp } from './utils'

export async function queryStkPush(
  baseUrl: string,
  accessToken: string,
  request: StkQueryRequest,
  http?: DarajaHttpOptions,
): Promise<StkQueryResponse> {
  const validated = parseWithSchema(StkQueryRequestSchema, request, 'STK Query request')

  const timestamp = getTimestamp()

  const body = {
    BusinessShortCode: validated.shortCode,
    Password: getStkPushPassword(validated.shortCode, validated.passKey, timestamp),
    Timestamp: timestamp,
    CheckoutRequestID: validated.checkoutRequestId,
  }

  const { data } = await httpRequest<StkQueryResponse>(
    `${baseUrl}/mpesa/stkpushquery/v1/query`,
    withDarajaHttp(
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body,
      },
      http,
    ),
  )

  return parseWithSchema(StkQueryResponseSchema, data, 'STK Query response') as StkQueryResponse
}
