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

export async function cmdStkPush(ctx: CliContext) {
  const args = ctx.args
  const env = ctx.env
  requireEnv(
    env,
    'MPESA_CONSUMER_KEY',
    'MPESA_CONSUMER_SECRET',
    'MPESA_ENVIRONMENT',
    'MPESA_SHORTCODE',
    'MPESA_PASSKEY',
    'MPESA_CALLBACK_URL',
  )

  const getArg = (flag: string) => {
    const idx = args.indexOf(flag)
    return idx !== -1 ? args[idx + 1] : undefined
  }

  let amount = Number(getArg('--amount') ?? 0)
  let phone = getArg('--phone') ?? ''
  let accountRef = getArg('--ref') ?? ''
  let desc = getArg('--desc') ?? 'Payment'

  if (!amount) amount = Number(await prompt('Amount (KES)'))
  if (!phone) phone = await prompt('Phone number (e.g. 0712345678)')
  if (!accountRef)
    accountRef = await prompt('Account reference', `CLI-${Date.now().toString(36).toUpperCase()}`)

  const baseUrl =
    env['MPESA_ENVIRONMENT'] === 'production'
      ? 'https://api.safaricom.co.ke'
      : 'https://sandbox.safaricom.co.ke'

  console.log(dim('\nFetching token…'))
  const token = await getToken(env['MPESA_CONSUMER_KEY']!, env['MPESA_CONSUMER_SECRET']!, baseUrl)

  const { formatSafaricomPhone } = await import('../../utils/phone/index.js')
  const msisdn = formatSafaricomPhone(phone)

  const { getStkPushPassword, getTimestamp } = await import('../../mpesa/stk-push/utils.js')
  const timestamp = getTimestamp()
  const password = getStkPushPassword(env['MPESA_SHORTCODE']!, env['MPESA_PASSKEY']!, timestamp)

  console.log(dim('Sending STK Push…\n'))

  try {
    const result = (await fetchJson(
      `${baseUrl}/mpesa/stkpush/v1/processrequest`,
      'POST',
      { Authorization: `Bearer ${token}` },
      {
        BusinessShortCode: env['MPESA_SHORTCODE'],
        Password: password,
        Timestamp: timestamp,
        TransactionType: 'CustomerPayBillOnline',
        Amount: Math.round(amount),
        PartyA: msisdn,
        PartyB: env['MPESA_SHORTCODE'],
        PhoneNumber: msisdn,
        CallBackURL: env['MPESA_CALLBACK_URL'],
        AccountReference: accountRef.slice(0, 12),
        TransactionDesc: desc.slice(0, 13),
      },
    )) as Record<string, string>

    if (result['ResponseCode'] === '0') {
      console.log(`${g('✔  STK Push sent successfully!')}\n`)
      console.log(`  ${b('CheckoutRequestID:')} ${c(result['CheckoutRequestID'] ?? '')}`)
      console.log(`  ${b('MerchantRequestID:')} ${result['MerchantRequestID'] ?? ''}`)
      console.log(`  ${b('CustomerMessage:')}   ${result['CustomerMessage'] ?? ''}`)
      console.log(`\n${dim('  Use `npx pesafy stk-query <CheckoutRequestID>` to check status.')}\n`)
    } else {
      console.log(`${r('✖  STK Push failed:')}\n`)
      console.log(JSON.stringify(result, null, 2))
    }
  } catch (e) {
    console.error(r(`✖  ${(e as Error).message}`))
    process.exit(1)
  }
}
