/**
 * Tests for src/adapters/shared/helpers.ts
 *
 * Covers:
 *  - resolveUrl: priority chain, missing-value error
 *  - fireHook: no-op when undefined, fires async fn, swallows errors
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { resolveUrl, fireHook } from './helpers'
import { PesafyError } from '../../utils/errors'

// ─── resolveUrl ───────────────────────────────────────────────────────────────

describe('resolveUrl', () => {
  it('returns explicit when all three sources are provided', () => {
    expect(
      resolveUrl('https://explicit.co', 'https://override.co', 'https://fallback.co', 'resultUrl'),
    ).toBe('https://explicit.co')
  })

  it('falls through to override when explicit is undefined', () => {
    expect(resolveUrl(undefined, 'https://override.co', 'https://fallback.co', 'resultUrl')).toBe(
      'https://override.co',
    )
  })

  it('falls through to fallback when explicit and override are undefined', () => {
    expect(resolveUrl(undefined, undefined, 'https://fallback.co', 'resultUrl')).toBe(
      'https://fallback.co',
    )
  })

  it('throws PesafyError when all sources are undefined', () => {
    expect(() => resolveUrl(undefined, undefined, undefined, 'resultUrl')).toThrow(PesafyError)
  })

  it('throws PesafyError when all sources are empty strings', () => {
    expect(() => resolveUrl('', '', '', 'resultUrl')).toThrow(PesafyError)
  })

  it('thrown error has VALIDATION_ERROR code', () => {
    let caught: PesafyError | undefined
    try {
      resolveUrl(undefined, undefined, undefined, 'queueTimeoutUrl')
    } catch (e) {
      caught = e as PesafyError
    }
    expect(caught).toBeInstanceOf(PesafyError)
    expect(caught!.code).toBe('VALIDATION_ERROR')
  })

  it('thrown error message includes the label', () => {
    let caught: PesafyError | undefined
    try {
      resolveUrl(undefined, undefined, undefined, 'mySpecialUrl')
    } catch (e) {
      caught = e as PesafyError
    }
    expect(caught!.message).toContain('mySpecialUrl')
  })

  it('explicit empty string does NOT win over a non-empty override', () => {
    // '' is falsy, so override should be used
    expect(resolveUrl('', 'https://override.co', undefined, 'url')).toBe('https://override.co')
  })

  it('returns explicit even if override and fallback are empty', () => {
    expect(resolveUrl('https://explicit.co', '', '', 'url')).toBe('https://explicit.co')
  })
})

// ─── fireHook ─────────────────────────────────────────────────────────────────

describe('fireHook', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('is a no-op when fn is undefined', () => {
    expect(() => fireHook(undefined, 'onStkSuccess')).not.toThrow()
    expect(console.error).not.toHaveBeenCalled()
  })

  it('calls the provided async function', async () => {
    const fn = vi.fn().mockResolvedValue(undefined)
    fireHook(fn, 'onStkSuccess')
    // Allow the microtask queue to flush
    await Promise.resolve()
    expect(fn).toHaveBeenCalledOnce()
  })

  it('does not throw synchronously even when fn rejects', () => {
    const fn = vi.fn().mockRejectedValue(new Error('boom'))
    expect(() => fireHook(fn, 'onStkSuccess')).not.toThrow()
  })

  it('logs an error including the label when fn rejects', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('hook-error'))
    fireHook(fn, 'onStkFailure')
    // Allow promise rejection to be handled
    await new Promise((r) => setTimeout(r, 10))
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining('onStkFailure'),
      expect.any(Error),
    )
  })

  it('fires the hook without awaiting (fire-and-forget)', () => {
    let settled = false
    const fn = vi.fn().mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 50))
      settled = true
    })
    fireHook(fn, 'onC2BConfirmation')
    // fireHook returns before the promise resolves
    expect(settled).toBe(false)
  })
})
