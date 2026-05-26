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

export async function cmdValidatePhone(ctx: CliContext) {
  const args = ctx.args
  let phone = args[0]
  if (!phone) phone = await prompt('Phone number to validate')

  try {
    const { formatSafaricomPhone } = await import('../../utils/phone/index.js')
    const normalised = formatSafaricomPhone(phone)
    console.log(`\n${g('✔')}  ${b(phone)} → ${c(normalised)}\n`)
  } catch (e) {
    console.error(`\n${r('✖')}  Invalid: ${(e as Error).message}\n`)
    process.exit(1)
  }
}
