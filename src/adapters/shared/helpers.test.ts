import { describe, expect, it, vi } from 'vitest'
import { PesafyError } from '../../utils/errors'
import { fireHook, resolveUrl } from './helpers'

describe('adapter helpers', () => {
  it('resolveUrl prefers explicit then override then fallback', () => {
    expect(resolveUrl('a', 'b', 'c', 'resultUrl')).toBe('a')
    expect(resolveUrl(undefined, 'b', 'c', 'resultUrl')).toBe('b')
    expect(resolveUrl(undefined, undefined, 'c', 'resultUrl')).toBe('c')
  })

  it('resolveUrl throws when all missing', () => {
    expect(() => resolveUrl(undefined, undefined, undefined, 'resultUrl')).toThrow(PesafyError)
  })

  it('fireHook swallows async errors', async () => {
    const err = vi.fn()
    const orig = console.error
    console.error = err
    fireHook(async () => {
      throw new Error('hook failed')
    }, 'testHook')
    await new Promise((r) => setTimeout(r, 10))
    expect(err).toHaveBeenCalled()
    console.error = orig
  })
})
