import type { IdempotencyManager } from '../../core/idempotency'

/**
 * Optional HTTP options for Daraja outbound calls.
 * Pass from `Mpesa` to enable idempotency without global async context.
 */
export interface DarajaHttpOptions {
  idempotency?: IdempotencyManager
}
