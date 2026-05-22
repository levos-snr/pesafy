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

export async function cmdToken(ctx: CliContext) {
  const env = ctx.env
  requireEnv(env, 'MPESA_CONSUMER_KEY', 'MPESA_CONSUMER_SECRET', 'MPESA_ENVIRONMENT')
  const baseUrl = getBaseUrl(env)

  process.stdout.write(dim('Fetching token…'))
  try {
    const token = await getToken(env['MPESA_CONSUMER_KEY']!, env['MPESA_CONSUMER_SECRET']!, baseUrl)
    process.stdout.write('\r')
    if (ctx.json) {
      printJson({ access_token: token, expires_in: 3600 })
      return
    }
    console.log(`\n${b('Access Token:')}\n\n${c(token)}\n`)
    console.log(dim('Token is valid for 3600 seconds (1 hour).'))
  } catch (e) {
    process.stdout.write('\r')
    console.error(r(`✖  ${(e as Error).message}`))
    process.exit(1)
  }
}
