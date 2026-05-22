// src/mpesa/webhooks/signature-verifier.ts

/**
 * Webhook verification utilities
 *
 * Daraja does NOT use HMAC webhook signatures like Stripe.
 * Instead, verify that callbacks come from whitelisted Safaricom IPs.
 *
 * Official Safaricom IP whitelist (from Getting Started docs):
 *   196.201.214.200
 *   196.201.214.206
 *   196.201.213.114
 *   196.201.214.207
 *   196.201.214.208
 *   196.201.213.44
 *   196.201.212.127
 *   196.201.212.138
 *   196.201.212.129
 *   196.201.212.136
 *   196.201.212.74
 *   196.201.212.69
 */

import { StkPushWebhookSchema } from '../../schemas/stk-push'
import { verifyWebhookHMAC, type WebhookHmacAlgorithm } from './hmac-verifier'
import type { StkPushWebhook } from './types'

/** Official Safaricom API Gateway IP addresses */
export const SAFARICOM_IPS: readonly string[] = [
  '196.201.214.200',
  '196.201.214.206',
  '196.201.213.114',
  '196.201.214.207',
  '196.201.214.208',
  '196.201.213.44',
  '196.201.212.127',
  '196.201.212.138',
  '196.201.212.129',
  '196.201.212.136',
  '196.201.212.74',
  '196.201.212.69',
] as const

/**
 * Returns true if requestIP is in the allowed list.
 * Defaults to the official Safaricom IP whitelist.
 */
export function verifyWebhookIP(
  requestIP: string,
  allowedIPs: readonly string[] = SAFARICOM_IPS,
): boolean {
  return allowedIPs.includes(requestIP)
}

/**
 * Parses and validates an STK Push webhook body.
 * Returns the typed payload or null if it doesn't match the expected shape.
 */
export function parseStkPushWebhook(body: unknown): StkPushWebhook | null {
  const result = StkPushWebhookSchema.safeParse(body)
  if (!result.success) return null
  return body as StkPushWebhook
}

export interface WebhookVerificationOptions {
  requestIP: string
  allowedIPs?: readonly string[]
  skipIPCheck?: boolean
  secret?: string
  signature?: string
  rawBody?: string | Buffer
  signatureHeader?: string
  requireHMAC?: boolean
  hmacAlgorithm?: WebhookHmacAlgorithm
}

export interface WebhookVerificationResult {
  valid: boolean
  ipValid: boolean
  hmacValid: boolean
  errors: string[]
}

/**
 * Combined webhook verification: IP allowlist (default) + optional HMAC.
 */
export async function verifyWebhook(
  options: WebhookVerificationOptions,
): Promise<WebhookVerificationResult> {
  const errors: string[] = []
  const allowed = options.allowedIPs ?? SAFARICOM_IPS

  const ipValid = options.skipIPCheck === true || verifyWebhookIP(options.requestIP, allowed)
  if (!ipValid) errors.push('Request IP is not in the Safaricom allowlist.')

  let hmacValid = true
  if (options.secret && options.signature && options.rawBody !== undefined) {
    hmacValid = await verifyWebhookHMAC(
      options.rawBody,
      options.signature,
      options.secret,
      options.hmacAlgorithm,
    )
    if (!hmacValid) errors.push('Webhook HMAC signature verification failed.')
  } else if (options.requireHMAC) {
    hmacValid = false
    errors.push('HMAC verification required but secret, signature, or rawBody missing.')
  }

  const valid = ipValid && hmacValid
  return { valid, ipValid, hmacValid, errors }
}

export { verifyWebhookHMAC } from './hmac-verifier'
