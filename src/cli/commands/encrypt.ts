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

export async function cmdEncrypt(ctx: CliContext) {
  const args = ctx.args
  const env = ctx.env

  let password = args[0]
  let certPath = args[1] ?? env['MPESA_CERTIFICATE_PATH']

  if (!password) password = await prompt('Initiator password to encrypt')
  if (!certPath) certPath = await prompt('Certificate path', './SandboxCertificate.cer')

  if (!existsSync(resolve(process.cwd(), certPath))) {
    console.error(r(`✖  Certificate not found: ${certPath}`))
    process.exit(1)
  }

  try {
    const { encryptSecurityCredential } = await import('../../core/encryption/index.js')
    const { readFile } = await import('node:fs/promises')
    const pem = await readFile(resolve(process.cwd(), certPath), 'utf-8')
    const credential = encryptSecurityCredential(password, pem)
    console.log(`\n${b('SecurityCredential (base64):')}\n\n${c(credential)}\n`)
    console.log(dim('Copy this value into MPESA_SECURITY_CREDENTIAL in your .env or config.'))
  } catch (e) {
    console.error(r(`✖  Encryption failed: ${(e as Error).message}`))
    process.exit(1)
  }
}
