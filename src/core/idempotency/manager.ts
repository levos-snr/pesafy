import { PesafyError } from '../../utils/errors'
import { generateIdempotencyKey } from './generate-key'
import { InMemoryIdempotencyStore, type IdempotencyStore } from './store'

export interface IdempotencyConfig {
  /** Default true for mutating POSTs */
  enabled?: boolean
  /** HTTP header name. Default: Idempotency-Key */
  headerName?: string
  /** Pluggable store; default in-memory */
  store?: IdempotencyStore
  /** Dedup window in ms. Default: 24h */
  ttlMs?: number
  /** Custom key generator */
  generateKey?: () => string
}

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000

export class IdempotencyManager {
  readonly enabled: boolean
  readonly headerName: string
  readonly ttlMs: number
  private readonly store: IdempotencyStore
  private readonly generateKey: () => string

  constructor(config: IdempotencyConfig = {}) {
    this.enabled = config.enabled !== false
    this.headerName = config.headerName ?? 'Idempotency-Key'
    this.ttlMs = config.ttlMs ?? DEFAULT_TTL_MS
    this.store = config.store ?? new InMemoryIdempotencyStore()
    this.generateKey = config.generateKey ?? generateIdempotencyKey
  }

  /**
   * Reserve an idempotency key before the HTTP call.
   * @throws PesafyError with IDEMPOTENCY_ERROR if duplicate in-flight/completed within TTL.
   */
  reserve(key?: string): string {
    if (!this.enabled) return key ?? this.generateKey()

    this.pruneExpired()

    const resolved = key ?? this.generateKey()
    const existing = this.store.get(resolved)

    if (existing) {
      const age = Date.now() - existing.createdAt
      if (age < this.ttlMs) {
        throw new PesafyError({
          code: 'IDEMPOTENCY_ERROR',
          message: `Duplicate request detected for idempotency key "${resolved}".`,
        })
      }
      this.store.delete(resolved)
    }

    this.store.set(resolved, { key: resolved, createdAt: Date.now() })
    return resolved
  }

  /** Mark key as successfully completed. */
  complete(key: string): void {
    if (!this.enabled) return
    const entry = this.store.get(key)
    if (entry) {
      this.store.set(key, { ...entry, completedAt: Date.now() })
    }
  }

  /** Release reservation on failure so callers can retry with same key. */
  release(key: string): void {
    if (!this.enabled) return
    this.store.delete(key)
  }

  private pruneExpired(): void {
    if (this.store instanceof InMemoryIdempotencyStore) {
      this.store.prune(this.ttlMs)
    }
  }
}
