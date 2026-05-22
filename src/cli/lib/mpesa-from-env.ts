import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { Mpesa } from '../../mpesa'
import type { MpesaConfig } from '../../mpesa/types'
import { encryptSecurityCredential } from '../../core/encryption'
import { requireEnv } from './env'
import { EXIT_CONFIG } from './output'

export async function mpesaFromEnv(
  env: Record<string, string>,
  opts: { requireInitiator?: boolean } = {},
): Promise<Mpesa> {
  requireEnv(env, 'MPESA_CONSUMER_KEY', 'MPESA_CONSUMER_SECRET', 'MPESA_ENVIRONMENT')

  const config: MpesaConfig = {
    consumerKey: env['MPESA_CONSUMER_KEY']!,
    consumerSecret: env['MPESA_CONSUMER_SECRET']!,
    environment: env['MPESA_ENVIRONMENT'] === 'production' ? 'production' : 'sandbox',
    lipaNaMpesaShortCode: env['MPESA_SHORTCODE'] ?? '',
    lipaNaMpesaPassKey: env['MPESA_PASSKEY'] ?? '',
  }

  if (opts.requireInitiator) {
    requireEnv(env, 'MPESA_INITIATOR_NAME', 'MPESA_INITIATOR_PASSWORD', 'MPESA_CERTIFICATE_PATH')
    const certPath = resolve(process.cwd(), env['MPESA_CERTIFICATE_PATH']!)
    if (!existsSync(certPath)) {
      console.error(`✖  Certificate not found: ${certPath}`)
      process.exit(EXIT_CONFIG)
    }
    const pem = await readFile(certPath, 'utf-8')
    const initiatorName = env['MPESA_INITIATOR_NAME']!
    const initiatorPassword = env['MPESA_INITIATOR_PASSWORD']!
    config.initiatorName = initiatorName
    config.initiatorPassword = initiatorPassword
    config.securityCredential = encryptSecurityCredential(initiatorPassword, pem)
  }

  return new Mpesa(config)
}
