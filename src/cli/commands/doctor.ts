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

export async function cmdDoctor(ctx: CliContext) {
  console.log(`\n${b('🩺  pesafy doctor')}\n`)
  const env = ctx.env
  let ok = true

  function check(key: string, hint = '') {
    if (env[key]) {
      console.log(`${g('✔')}  ${key}`)
    } else {
      console.log(`${r('✖')}  ${key}${hint ? dim(` — ${hint}`) : ''}`)
      ok = false
    }
  }

  console.log(b('Core:'))
  check('MPESA_CONSUMER_KEY', 'Get from https://developer.safaricom.co.ke')
  check('MPESA_CONSUMER_SECRET')
  check('MPESA_ENVIRONMENT', "'sandbox' or 'production'")

  const envVal = env['MPESA_ENVIRONMENT'] ?? ''
  if (envVal && envVal !== 'sandbox' && envVal !== 'production') {
    console.log(r(`  ✖  MPESA_ENVIRONMENT must be "sandbox" or "production", got "${envVal}"`))
    ok = false
  }

  console.log(`\n${b('STK Push:')}`)
  check('MPESA_SHORTCODE')
  check('MPESA_PASSKEY')
  check('MPESA_CALLBACK_URL', 'Must be a publicly accessible HTTPS URL in production')

  const cb = env['MPESA_CALLBACK_URL'] ?? ''
  if (cb && envVal === 'production' && !cb.startsWith('https://')) {
    console.log(r('  ✖  MPESA_CALLBACK_URL must be HTTPS in production'))
    ok = false
  }
  if (
    cb &&
    ['mpesa', 'safaricom', '.exe', 'cmd', 'sql'].some((kw) => cb.toLowerCase().includes(kw))
  ) {
    console.log(r('  ✖  MPESA_CALLBACK_URL contains a forbidden keyword (mpesa/safaricom/etc.)'))
    ok = false
  }

  console.log(`\n${b('Initiator (Account Balance / B2C / Reversal / Balance — optional):')}`)
  const hasInitiator = !!(env['MPESA_INITIATOR_NAME'] && env['MPESA_INITIATOR_PASSWORD'])
  if (!hasInitiator) {
    console.log(dim('  — Not configured (required for Account Balance, B2C, Reversal, Tax)'))
  } else {
    check('MPESA_INITIATOR_NAME')
    check('MPESA_INITIATOR_PASSWORD')
    const certPath = env['MPESA_CERTIFICATE_PATH']
    if (certPath) {
      const fullPath = resolve(process.cwd(), certPath)
      if (existsSync(fullPath)) {
        console.log(`${g('✔')}  MPESA_CERTIFICATE_PATH ${dim(`(${fullPath})`)}`)
      } else {
        console.log(`${r('✖')}  MPESA_CERTIFICATE_PATH — file not found: ${fullPath}`)
        ok = false
      }
    } else {
      console.log(y('⚠  MPESA_CERTIFICATE_PATH not set — download from Safaricom Daraja portal'))
    }
  }

  console.log(`\n${b('Async result URLs (required for Account Balance, Reversal, B2C):')}`)
  if (env['MPESA_RESULT_URL']) {
    console.log(`${g('✔')}  MPESA_RESULT_URL`)
    const resultUrl = env['MPESA_RESULT_URL']
    if (envVal === 'production' && !resultUrl.startsWith('https://')) {
      console.log(r('  ✖  MPESA_RESULT_URL must be HTTPS in production'))
      ok = false
    }
  } else {
    console.log(y('⚠  MPESA_RESULT_URL not set — required for Account Balance, Reversal, B2C'))
  }

  if (env['MPESA_QUEUE_TIMEOUT_URL']) {
    console.log(`${g('✔')}  MPESA_QUEUE_TIMEOUT_URL`)
  } else {
    console.log(
      y('⚠  MPESA_QUEUE_TIMEOUT_URL not set — required for Account Balance, Reversal, B2C'),
    )
  }

  console.log('')
  if (ok) {
    console.log(`${g('✔  All checks passed!')} Your config looks good.\n`)
  } else {
    console.log(
      `${r('✖  Some checks failed.')} Fix the issues above, then re-run ${c('npx pesafy doctor')}.\n`,
    )
    process.exit(1)
  }
}
