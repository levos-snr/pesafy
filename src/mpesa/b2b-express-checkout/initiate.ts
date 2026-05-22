/**
 * src/mpesa/b2b-express-checkout/initiate.ts
 *
 * B2B Express Checkout USSD Push to Till implementation.
 */

import { generateRequestRefId } from '../../core/idempotency'
import { parseWithSchema } from '../../core/validation/zod-error'
import {
  B2BExpressCheckoutRequestSchema,
  B2BExpressCheckoutResponseSchema,
} from '../../schemas/b2b'
import { httpRequest, type DarajaHttpOptions, withDarajaHttp } from '../../utils/http'
import type { B2BExpressCheckoutRequest, B2BExpressCheckoutResponse } from './types'

export async function initiateB2BExpressCheckout(
  baseUrl: string,
  accessToken: string,
  request: B2BExpressCheckoutRequest,
  http?: DarajaHttpOptions,
): Promise<B2BExpressCheckoutResponse> {
  const validated = parseWithSchema(
    B2BExpressCheckoutRequestSchema,
    request,
    'B2B Express Checkout request',
  )

  const amount = Math.round(validated.amount)

  const payload = {
    primaryShortCode: String(validated.primaryShortCode),
    receiverShortCode: String(validated.receiverShortCode),
    amount: String(amount),
    paymentRef: validated.paymentRef,
    callbackUrl: validated.callbackUrl,
    partnerName: validated.partnerName,
    RequestRefID: validated.requestRefId ?? generateRequestRefId(),
  }

  const { data } = await httpRequest<B2BExpressCheckoutResponse>(
    `${baseUrl}/v1/ussdpush/get-msisdn`,
    withDarajaHttp(
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: payload,
      },
      http,
    ),
  )

  return parseWithSchema(B2BExpressCheckoutResponseSchema, data, 'B2B Express Checkout response')
}
