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

export async function cmdHelp(ctx: CliContext) {
  void ctx
  console.log(`
${b(`pesafy`)} ${dim(`v${getPkgVersion()}`)} — M-PESA Daraja SDK CLI

${b('SETUP')}
  ${g('init')}                  Scaffold .env interactively
  ${g('doctor')}                Validate .env configuration
  ${g('token')}                 Print Daraja OAuth token
  ${g('encrypt')}               Encrypt initiator password → SecurityCredential
  ${g('validate-phone')} ${c('<phone>')}  Normalise Kenyan MSISDN

${b('PAYMENTS')}
  ${g('stk-push')}              STK Push (M-PESA Express)
  ${g('stk-query')} ${c('<checkoutId>')}  Query STK status
  ${g('b2b-checkout')}          B2B Express Checkout
  ${g('qr-generate')}           Dynamic QR (JSON body optional)

${b('ASYNC')}
  ${g('balance')}               Account balance query
  ${g('reversal')} ${c('<txId>')}         Transaction reversal
  ${g('tx-status')}              Transaction status query
  ${g('b2c-payment')}            B2C account top-up
  ${g('b2c-disburse')}           B2C disbursement
  ${g('tax-remit')}              KRA tax remittance
  ${g('register-c2b-urls')}     Register C2B URLs
  ${g('simulate-c2b')}          C2B simulate (sandbox)

${b('BILLS')}
  ${g('bills')} ${c('<optin|invoice|bulk|reconcile>')}  Bill Manager API

${b('FLAGS')}
  ${g('--json')}                Machine-readable output
  ${g('--env-file')} ${c('<path>')}   Alternate .env path
  ${g('--env')} ${c('sandbox|production')}  Override MPESA_ENVIRONMENT

${b('UTILS')}
  ${g('version')}               Print version
  ${g('help')}                  Show this help

${b('ENVIRONMENT')}
  All commands read from .env in the current directory.
  Required keys:
    MPESA_CONSUMER_KEY     — Daraja consumer key
    MPESA_CONSUMER_SECRET  — Daraja consumer secret
    MPESA_ENVIRONMENT      — "sandbox" | "production"

  STK Push additionally requires:
    MPESA_SHORTCODE        — Paybill / HO shortcode
    MPESA_PASSKEY          — Lipa Na M-PESA passkey
    MPESA_CALLBACK_URL     — Public callback URL

  Initiator APIs (Account Balance / B2C / Reversal) additionally require:
    MPESA_INITIATOR_NAME
    MPESA_INITIATOR_PASSWORD
    MPESA_CERTIFICATE_PATH — Path to .cer file
    MPESA_RESULT_URL       — Public URL for async balance/reversal result
    MPESA_QUEUE_TIMEOUT_URL

${b('ACCOUNT BALANCE NOTES')}
  The Account Balance API is ASYNCHRONOUS.
  The CLI submits the request and prints the OriginatorConversationID.
  Daraja will POST the actual balance data to MPESA_RESULT_URL.

  IdentifierType values:
    1 = MSISDN
    2 = Till Number
    4 = Organisation ShortCode (default, most common)

${b('EXAMPLES')}
  ${dim('$ npx pesafy init')}
  ${dim('$ npx pesafy stk-push --amount 100 --phone 254712345678')}
  ${dim('$ npx pesafy stk-query ws_CO_1234567890')}
  ${dim('$ npx pesafy balance --shortcode 600000 --identifier-type 4')}
  ${dim('$ npx pesafy token')}
  ${dim('$ npx pesafy doctor')}
  ${dim('$ npx pesafy validate-phone 0712345678')}
`)
}
