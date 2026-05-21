import { createHmac, timingSafeEqual } from 'node:crypto'

/** Default algorithm until Safaricom documents the official scheme. */
export const DEFAULT_WEBHOOK_HMAC_ALGORITHM = 'sha256' as const

export type WebhookHmacAlgorithm = 'sha256' | 'sha512'

/**
 * Verify webhook HMAC signature (preview — opt-in until Safaricom publishes spec).
 *
 * @param payload - Raw request body (string or Buffer)
 * @param signature - Value from the signature header (hex-encoded by default)
 * @param secret - Shared webhook secret
 */
export function verifyWebhookHMAC(
  payload: string | Buffer,
  signature: string,
  secret: string,
  algorithm: WebhookHmacAlgorithm = DEFAULT_WEBHOOK_HMAC_ALGORITHM,
): boolean {
  if (!secret || !signature) return false

  const body = typeof payload === 'string' ? payload : payload.toString('utf8')
  const expected = createHmac(algorithm, secret).update(body).digest('hex')

  try {
    const sigBuf = Buffer.from(signature.trim(), 'hex')
    const expBuf = Buffer.from(expected, 'hex')
    if (sigBuf.length !== expBuf.length) return false
    return timingSafeEqual(sigBuf, expBuf)
  } catch {
    return false
  }
}
