/**
 * In-memory idempotency store (per-process).
 * For multi-instance deployments, supply a custom IdempotencyStore (e.g. Redis).
 */

export interface IdempotencyEntry {
  key: string
  createdAt: number
  completedAt?: number
}

export interface IdempotencyStore {
  get(key: string): IdempotencyEntry | undefined
  set(key: string, entry: IdempotencyEntry): void
  delete(key: string): void
}

export class InMemoryIdempotencyStore implements IdempotencyStore {
  private readonly entries = new Map<string, IdempotencyEntry>()

  get(key: string): IdempotencyEntry | undefined {
    return this.entries.get(key)
  }

  set(key: string, entry: IdempotencyEntry): void {
    this.entries.set(key, entry)
  }

  delete(key: string): void {
    this.entries.delete(key)
  }

  /** Remove entries older than ttlMs. */
  prune(ttlMs: number): void {
    const cutoff = Date.now() - ttlMs
    for (const [key, entry] of this.entries) {
      if (entry.createdAt < cutoff) this.entries.delete(key)
    }
  }
}
