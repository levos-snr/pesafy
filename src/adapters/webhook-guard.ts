import { verifyWebhook } from '../mpesa/webhooks/signature-verifier'

/** Optional webhook security settings shared by framework adapters. */
export interface AdapterWebhookSecurityConfig {
  /** Skip Safaricom IP allowlist (local dev only). */
  skipIPCheck?: boolean
  /** Shared secret for opt-in HMAC verification. */
  webhookSecret?: string
  /** Reject when HMAC is required but missing/invalid. */
  requireHMAC?: boolean
  /** Header carrying the HMAC signature (default: x-safaricom-signature). */
  signatureHeader?: string
}

const DEFAULT_SIGNATURE_HEADER = 'x-safaricom-signature'

/**
 * Verify webhook IP (+ optional HMAC). Logs warnings on failure; does not throw.
 * Returns whether verification passed (IP and HMAC when configured).
 */
export async function guardWebhookRequest(
  requestIP: string,
  rawBody: string | undefined,
  getHeader: (name: string) => string | undefined,
  config: AdapterWebhookSecurityConfig,
): Promise<boolean> {
  const headerName = config.signatureHeader ?? DEFAULT_SIGNATURE_HEADER
  const signature =
    getHeader(headerName) ??
    getHeader(headerName.toLowerCase()) ??
    getHeader(headerName.toUpperCase())

  const result = await verifyWebhook({
    requestIP,
    ...(config.skipIPCheck !== undefined ? { skipIPCheck: config.skipIPCheck } : {}),
    ...(config.webhookSecret !== undefined ? { secret: config.webhookSecret } : {}),
    ...(signature !== undefined ? { signature } : {}),
    ...(rawBody !== undefined ? { rawBody } : {}),
    ...(config.requireHMAC !== undefined ? { requireHMAC: config.requireHMAC } : {}),
  })

  if (!result.valid) {
    console.warn('[pesafy] Webhook verification failed:', result.errors.join('; '))
  }

  return result.valid
}
