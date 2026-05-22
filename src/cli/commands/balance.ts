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

export async function cmdBalance(ctx: CliContext) {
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

  const getArg = (flag: string) => {
    const idx = args.indexOf(flag)
    return idx !== -1 ? args[idx + 1] : undefined
  }

  // PartyA — the shortcode being queried
  const partyA =
    getArg('--shortcode') ??
    args[0] ??
    env['MPESA_SHORTCODE'] ??
    (await prompt('Shortcode to query (PartyA)'))

  // IdentifierType — defaults to "4" (Organisation ShortCode) per Daraja docs
  const identifierTypeRaw = getArg('--identifier-type') ?? env['MPESA_IDENTIFIER_TYPE'] ?? '4'
  const validIdentifierTypes = ['1', '2', '4'] as const
  type IdentifierType = '1' | '2' | '4'
  if (!validIdentifierTypes.includes(identifierTypeRaw as IdentifierType)) {
    console.error(
      r(
        `✖  Invalid --identifier-type "${identifierTypeRaw}". Must be "1" (MSISDN), "2" (Till), or "4" (ShortCode).`,
      ),
    )
    process.exit(1)
  }
  const identifierType = identifierTypeRaw as IdentifierType

  const remarks = getArg('--remarks') ?? 'Balance query via pesafy CLI'

  const resultUrl = env['MPESA_RESULT_URL'] ?? (await prompt('Result URL'))
  const queueTimeoutUrl = env['MPESA_QUEUE_TIMEOUT_URL'] ?? (await prompt('Queue Timeout URL'))

  // Validate URLs are present
  if (!resultUrl.trim()) {
    console.error(r('✖  ResultURL is required. Set MPESA_RESULT_URL in your .env'))
    process.exit(1)
  }
  if (!queueTimeoutUrl.trim()) {
    console.error(r('✖  QueueTimeOutURL is required. Set MPESA_QUEUE_TIMEOUT_URL in your .env'))
    process.exit(1)
  }

  const baseUrl =
    env['MPESA_ENVIRONMENT'] === 'production'
      ? 'https://api.safaricom.co.ke'
      : 'https://sandbox.safaricom.co.ke'

  console.log(dim('\nFetching token…'))
  const token = await getToken(env['MPESA_CONSUMER_KEY']!, env['MPESA_CONSUMER_SECRET']!, baseUrl)

  // Encrypt initiator password using the certificate
  const { encryptSecurityCredential } = await import('../../core/encryption/index.js')
  const { readFile } = await import('node:fs/promises')
  const certPath = env['MPESA_CERTIFICATE_PATH'] ?? './SandboxCertificate.cer'

  if (!existsSync(resolve(process.cwd(), certPath))) {
    console.error(r(`✖  Certificate not found: ${certPath}`))
    console.error(dim('  Download from Safaricom Daraja portal and set MPESA_CERTIFICATE_PATH'))
    process.exit(1)
  }

  const pem = await readFile(resolve(process.cwd(), certPath), 'utf-8')
  const securityCredential = encryptSecurityCredential(env['MPESA_INITIATOR_PASSWORD']!, pem)

  console.log(dim('Sending Account Balance query…\n'))

  const identifierTypeLabel: Record<IdentifierType, string> = {
    '1': 'MSISDN',
    '2': 'Till Number',
    '4': 'Organisation ShortCode',
  }

  try {
    // Exactly 8 fields per Daraja Account Balance spec
    const result = (await fetchJson(
      `${baseUrl}/mpesa/accountbalance/v1/query`,
      'POST',
      { Authorization: `Bearer ${token}` },
      {
        Initiator: env['MPESA_INITIATOR_NAME'],
        SecurityCredential: securityCredential,
        CommandID: 'AccountBalance',
        PartyA: String(partyA),
        IdentifierType: identifierType,
        ResultURL: resultUrl,
        QueueTimeOutURL: queueTimeoutUrl,
        Remarks: remarks,
      },
    )) as Record<string, string>

    if (result['ResponseCode'] === '0') {
      console.log(`${g('✔  Account Balance query submitted!')}\n`)
      console.log(
        `  ${b('OriginatorConversationID:')} ${c(result['OriginatorConversationID'] ?? '')}`,
      )
      console.log(`  ${b('ConversationID:')}           ${result['ConversationID'] ?? ''}`)
      console.log(`  ${b('ResponseDescription:')}      ${result['ResponseDescription'] ?? ''}`)
      console.log(`  ${b('PartyA (shortcode):')}       ${partyA}`)
      console.log(
        `  ${b('IdentifierType:')}           ${identifierType} (${identifierTypeLabel[identifierType]})`,
      )
      console.log()
      console.log(
        dim(`  ⚠  This API is ASYNCHRONOUS. The balance data will be POSTed to:\n  ${resultUrl}\n`),
      )
      console.log(
        dim(
          `  Save the OriginatorConversationID to correlate the async callback.\n` +
            `  If the callback fails, check the M-PESA org portal manually.\n`,
        ),
      )
    } else {
      console.log(`${r('✖  Account Balance query failed:')}\n`)
      console.log(JSON.stringify(result, null, 2))

      // Provide helpful hints for common error codes
      const errorCode = result['errorCode'] ?? ''
      if (errorCode === '18' || result['ResponseDescription']?.includes('initiator')) {
        console.log(y('\n  Hint: Error 18 = Initiator Credential Check Failure'))
        console.log(dim('  — Verify MPESA_INITIATOR_NAME is the correct API operator username'))
        console.log(
          dim('  — Confirm the API user is active (not dormant) on the M-PESA org portal'),
        )
        console.log(dim('  — Ensure the certificate matches the environment (sandbox/production)'))
      } else if (errorCode === '20') {
        console.log(y('\n  Hint: Error 20 = Unresolved Initiator'))
        console.log(
          dim('  — The initiator username was not found. Log in to the M-PESA portal to verify.'),
        )
      } else if (errorCode === '21') {
        console.log(y('\n  Hint: Error 21 = Initiator to Primary Party Permission Failure'))
        console.log(dim('  — The API user does not have the "Balance Query ORG API" role.'))
        console.log(dim('  — Ask your Business Administrator to assign the correct role.'))
      } else if (errorCode === '15') {
        console.log(y('\n  Hint: Error 15 = Duplicate Detected'))
        console.log(
          dim('  — A request with the same OriginatorConversationID was already submitted.'),
        )
      }
    }
  } catch (e) {
    console.error(r(`✖  ${(e as Error).message}`))
    process.exit(1)
  }
}
