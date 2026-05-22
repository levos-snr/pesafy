/** Default algorithm until Safaricom documents the official scheme. */
export const DEFAULT_WEBHOOK_HMAC_ALGORITHM = 'sha256' as const

export type WebhookHmacAlgorithm = 'sha256' | 'sha512'

const ALGO_MAP: Record<WebhookHmacAlgorithm, string> = {
  sha256: 'SHA-256',
  sha512: 'SHA-512',
}

function hexToBytes(hex: string): Uint8Array | null {
  const trimmed = hex.trim()
  if (!/^[0-9a-fA-F]+$/.test(trimmed) || trimmed.length % 2 !== 0) return null
  const bytes = new Uint8Array(trimmed.length / 2)
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Number.parseInt(trimmed.slice(i * 2, i * 2 + 2), 16)
  }
  return bytes
}

function bytesToHex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Constant-time comparison for equal-length byte arrays. */
function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) {
    diff |= a[i]! ^ b[i]!
  }
  return diff === 0
}

/**
 * Verify webhook HMAC signature (preview — opt-in until Safaricom publishes spec).
 * Uses Web Crypto (`globalThis.crypto.subtle`) for Node, Bun, Deno, and Workers.
 */
export async function verifyWebhookHMAC(
  payload: string | ArrayBuffer | Uint8Array,
  signature: string,
  secret: string,
  algorithm: WebhookHmacAlgorithm = DEFAULT_WEBHOOK_HMAC_ALGORITHM,
): Promise<boolean> {
  if (!secret || !signature) return false

  const subtle = globalThis.crypto?.subtle
  if (!subtle) return false

  const body =
    typeof payload === 'string'
      ? new TextEncoder().encode(payload)
      : payload instanceof Uint8Array
        ? payload
        : new Uint8Array(payload)

  const sigBytes = hexToBytes(signature)
  if (!sigBytes) return false

  try {
    const key = await subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: ALGO_MAP[algorithm] },
      false,
      ['sign'],
    )
    const mac = await subtle.sign('HMAC', key, body as BufferSource)
    const expected = hexToBytes(bytesToHex(mac))
    if (!expected) return false
    return timingSafeEqualBytes(sigBytes, expected)
  } catch {
    return false
  }
}
