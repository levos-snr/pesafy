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

export async function cmdRegisterC2BUrls(ctx: CliContext) {
  const args = ctx.args
  const env = ctx.env
  requireEnv(env, 'MPESA_CONSUMER_KEY', 'MPESA_CONSUMER_SECRET', 'MPESA_ENVIRONMENT')

  const shortCode = args[0] ?? env['MPESA_SHORTCODE'] ?? (await prompt('Shortcode'))
  const confirmationUrl = args[1] ?? (await prompt('Confirmation URL'))
  const validationUrl = args[2] ?? (await prompt('Validation URL'))
  const responseType = (args[3] ??
    (await prompt('Response type (Completed/Cancelled)', 'Completed'))) as 'Completed' | 'Cancelled'

  const baseUrl =
    env['MPESA_ENVIRONMENT'] === 'production'
      ? 'https://api.safaricom.co.ke'
      : 'https://sandbox.safaricom.co.ke'

  const token = await getToken(env['MPESA_CONSUMER_KEY']!, env['MPESA_CONSUMER_SECRET']!, baseUrl)

  try {
    const result = (await fetchJson(
      `${baseUrl}/mpesa/c2b/v2/registerurl`,
      'POST',
      { Authorization: `Bearer ${token}` },
      {
        ShortCode: shortCode,
        ResponseType: responseType,
        ConfirmationURL: confirmationUrl,
        ValidationURL: validationUrl,
      },
    )) as Record<string, string>

    if (result['ResponseCode'] === '0') {
      console.log(`\n${g('✔  C2B URLs registered successfully!')}\n`)
    } else {
      console.log(r('✖  Registration failed:'))
      console.log(JSON.stringify(result, null, 2))
    }
  } catch (e) {
    console.error(r(`✖  ${(e as Error).message}`))
    process.exit(1)
  }
}
