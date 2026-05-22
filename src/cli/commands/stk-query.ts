import type { CliContext } from '../lib/context'
import { getPkgVersion, prompt } from '../lib/context'
import { getBaseUrl, requireEnv } from '../lib/env'
import { fetchJson, getToken } from '../lib/daraja'
import { b, c, dim, g, printJson, r, y } from '../lib/output'
import { existsSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { encryptSecurityCredential } from '../../core/encryption'
import { readFile } from 'node:fs/promises'
import { Mpesa } from '../../mpesa'
import { formatSafaricomPhone } from '../../utils/phone'
import { mpesaFromEnv } from '../lib/mpesa-from-env'

export async function cmdStkQuery(ctx: CliContext) {
  const args = ctx.args
  const env = ctx.env
  requireEnv(
    env,
    'MPESA_CONSUMER_KEY',
    'MPESA_CONSUMER_SECRET',
    'MPESA_ENVIRONMENT',
    'MPESA_SHORTCODE',
    'MPESA_PASSKEY',
  )

  let checkoutId = args[0]
  if (!checkoutId) checkoutId = await prompt('CheckoutRequestID')

  const baseUrl =
    env['MPESA_ENVIRONMENT'] === 'production'
      ? 'https://api.safaricom.co.ke'
      : 'https://sandbox.safaricom.co.ke'

  const token = await getToken(env['MPESA_CONSUMER_KEY']!, env['MPESA_CONSUMER_SECRET']!, baseUrl)
  const { getStkPushPassword, getTimestamp } = await import('../../mpesa/stk-push/utils.js')
  const timestamp = getTimestamp()
  const password = getStkPushPassword(env['MPESA_SHORTCODE']!, env['MPESA_PASSKEY']!, timestamp)

  try {
    const result = (await fetchJson(
      `${baseUrl}/mpesa/stkpushquery/v1/query`,
      'POST',
      { Authorization: `Bearer ${token}` },
      {
        BusinessShortCode: env['MPESA_SHORTCODE'],
        Password: password,
        Timestamp: timestamp,
        CheckoutRequestID: checkoutId,
      },
    )) as Record<string, unknown>

    const code = result['ResultCode'] as number
    const desc = result['ResultDesc'] as string

    if (code === 0) {
      console.log(`\n${g('✔  Payment confirmed!')} — ${desc}\n`)
    } else {
      console.log(`\n${y('⚠  Payment not complete')} (code ${code}) — ${desc}\n`)
    }
    console.log(JSON.stringify(result, null, 2))
  } catch (e) {
    console.error(r(`✖  ${(e as Error).message}`))
    process.exit(1)
  }
}

/**
 * Account Balance CLI command
 *
 * Daraja API: POST /mpesa/accountbalance/v1/query
 *
 * ASYNCHRONOUS — submits the request and returns OriginatorConversationID.
 * Actual balance data arrives via POST to MPESA_RESULT_URL.
 *
 * Required env:
 *   MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, MPESA_ENVIRONMENT
 *   MPESA_INITIATOR_NAME, MPESA_INITIATOR_PASSWORD, MPESA_CERTIFICATE_PATH
 *   MPESA_RESULT_URL, MPESA_QUEUE_TIMEOUT_URL
 *
 * Required org portal role: "Balance Query ORG API"
 *
 * Flags:
 *   --shortcode <code>        — PartyA shortcode to query (default: MPESA_SHORTCODE)
 *   --identifier-type <type>  — "1" MSISDN | "2" Till | "4" ShortCode (default: "4")
 *   --remarks <text>          — Optional remarks (default: "Balance query via pesafy CLI")
 */
