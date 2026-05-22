import { describe, expect, it } from 'vitest'
import {
  generateIdempotencyKey,
  generateOriginatorConversationId,
  generateRequestRefId,
  IdempotencyManager,
  InMemoryIdempotencyStore,
} from '../src/core/idempotency'
import { PesafyError } from '../src/utils/errors'

describe('idempotency', () => {
  it('generateIdempotencyKey returns UUID', () => {
    expect(generateIdempotencyKey()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    )
  })

  it('generateOriginatorConversationId is prefixed', () => {
    expect(generateOriginatorConversationId()).toMatch(/^pesafy-/)
  })

  it('generateRequestRefId returns UUID', () => {
    expect(generateRequestRefId()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    )
  })

  it('manager throws on duplicate reserve', () => {
    const manager = new IdempotencyManager({ enabled: true })
    const key = 'test-key'
    manager.reserve(key)
    expect(() => manager.reserve(key)).toThrow(PesafyError)
    try {
      manager.reserve(key)
    } catch (e) {
      expect((e as PesafyError).code).toBe('IDEMPOTENCY_ERROR')
    }
  })

  it('manager allows retry after release', () => {
    const manager = new IdempotencyManager({ enabled: true })
    const key = 'retry-key'
    manager.reserve(key)
    manager.release(key)
    expect(() => manager.reserve(key)).not.toThrow()
  })

  it('InMemoryIdempotencyStore prunes expired entries', () => {
    const store = new InMemoryIdempotencyStore()
    store.set('old', { key: 'old', createdAt: Date.now() - 100_000 })
    store.prune(50_000)
    expect(store.get('old')).toBeUndefined()
  })

  it('disabled manager passes through keys', () => {
    const manager = new IdempotencyManager({ enabled: false })
    expect(manager.reserve('custom')).toBe('custom')
  })
})
