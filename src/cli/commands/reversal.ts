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

export async function cmdReversal(ctx: CliContext) {
  const args = ctx.args
  const env = ctx.env
  requireEnv(
    env,
    'MPESA_CONSUMER_KEY',
    'MPESA_CONSUMER_SECRET',
    'MPESA_ENVIRONMENT',
    'MPESA_INITIATOR_NAME',
    'MPESA_INITIATOR_PASSWORD',
  )

  const transactionId = args[0] ?? (await prompt('Transaction ID to reverse'))
  const receiverParty =
    args[1] ?? env['MPESA_SHORTCODE'] ?? (await prompt('Receiver Party (shortcode)'))
  const amount = Number(args[2] ?? (await prompt('Amount to reverse')))
  const resultUrl = env['MPESA_RESULT_URL'] ?? (await prompt('Result URL'))
  const queueTimeoutUrl = env['MPESA_QUEUE_TIMEOUT_URL'] ?? (await prompt('Queue Timeout URL'))

  const baseUrl =
    env['MPESA_ENVIRONMENT'] === 'production'
      ? 'https://api.safaricom.co.ke'
      : 'https://sandbox.safaricom.co.ke'

  const token = await getToken(env['MPESA_CONSUMER_KEY']!, env['MPESA_CONSUMER_SECRET']!, baseUrl)

  const { encryptSecurityCredential } = await import('../../core/encryption/index.js')
  const { readFile } = await import('node:fs/promises')
  const certPath = env['MPESA_CERTIFICATE_PATH'] ?? './SandboxCertificate.cer'
  const pem = await readFile(resolve(process.cwd(), certPath), 'utf-8')
  const cred = encryptSecurityCredential(env['MPESA_INITIATOR_PASSWORD']!, pem)

  try {
    const result = (await fetchJson(
      `${baseUrl}/mpesa/reversal/v1/request`,
      'POST',
      { Authorization: `Bearer ${token}` },
      {
        Initiator: env['MPESA_INITIATOR_NAME'],
        SecurityCredential: cred,
        CommandID: 'TransactionReversal',
        TransactionID: transactionId,
        Amount: String(Math.round(amount)),
        ReceiverParty: receiverParty,
        RecieverIdentifierType: '4',
        ResultURL: resultUrl,
        QueueTimeOutURL: queueTimeoutUrl,
        Remarks: 'Reversal via pesafy CLI',
        Occasion: '',
      },
    )) as Record<string, string>

    if (result['ResponseCode'] === '0') {
      console.log(`\n${g('✔  Reversal submitted!')} Result will be POSTed to:\n  ${c(resultUrl)}\n`)
    } else {
      console.log(r('✖  Reversal failed:'))
      console.log(JSON.stringify(result, null, 2))
    }
  } catch (e) {
    console.error(r(`✖  ${(e as Error).message}`))
    process.exit(1)
  }
}
