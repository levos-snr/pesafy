/**
 * Generate idempotency keys for Daraja mutating requests.
 */

/** UUID v4 idempotency key, optionally prefixed for debugging. */
export function generateIdempotencyKey(prefix?: string): string {
  const id = crypto.randomUUID()
  return prefix ? `${prefix}-${id}` : id
}

/** Daraja OriginatorConversationID — unique per async API request. */
export function generateOriginatorConversationId(): string {
  return generateIdempotencyKey('pesafy')
}

/** B2B Express RequestRefID — unique per checkout request. */
export function generateRequestRefId(): string {
  return crypto.randomUUID()
}
