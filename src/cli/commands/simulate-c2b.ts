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

export async function cmdSimulateC2B(ctx: CliContext) {
  const args = ctx.args
  const env = ctx.env
  requireEnv(env, 'MPESA_CONSUMER_KEY', 'MPESA_CONSUMER_SECRET')
  if (env['MPESA_ENVIRONMENT'] === 'production') {
    console.error(r('✖  C2B simulate is only available in sandbox.'))
    process.exit(1)
  }

  const shortCode = args[0] ?? env['MPESA_SHORTCODE'] ?? (await prompt('Shortcode'))
  const amount = Number(args[1] ?? (await prompt('Amount (KES)')))
  const msisdn = args[2] ?? (await prompt('MSISDN', '254708374149'))
  const commandId = (args[3] ??
    (await prompt(
      'CommandID (CustomerPayBillOnline/CustomerBuyGoodsOnline)',
      'CustomerPayBillOnline',
    ))) as string
  const billRef =
    commandId === 'CustomerBuyGoodsOnline'
      ? undefined
      : (args[4] ?? (await prompt('BillRefNumber (account ref)', '')))

  const baseUrl = 'https://sandbox.safaricom.co.ke'
  const token = await getToken(env['MPESA_CONSUMER_KEY']!, env['MPESA_CONSUMER_SECRET']!, baseUrl)

  const payload: Record<string, unknown> = {
    ShortCode: Number(shortCode),
    CommandID: commandId,
    Amount: Math.round(amount),
    Msisdn: Number(msisdn),
  }
  if (commandId !== 'CustomerBuyGoodsOnline') payload['BillRefNumber'] = billRef ?? ''

  try {
    const result = (await fetchJson(
      `${baseUrl}/mpesa/c2b/v2/simulate`,
      'POST',
      { Authorization: `Bearer ${token}` },
      payload,
    )) as Record<string, string>
    if (result['ResponseCode'] === '0') {
      console.log(`\n${g('✔  C2B simulation submitted!')}\n`)
    } else {
      console.log(r('✖  Simulation failed:'))
      console.log(JSON.stringify(result, null, 2))
    }
  } catch (e) {
    console.error(r(`✖  ${(e as Error).message}`))
    process.exit(1)
  }
}
