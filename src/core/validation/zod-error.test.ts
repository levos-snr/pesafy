import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { parseWithSchema, safeParseWithSchema, zodToPesafyError } from './zod-error'

describe('zod-error helpers', () => {
  const schema = z.object({ amount: z.number().positive() })

  it('zodToPesafyError maps issues to VALIDATION_ERROR', () => {
    const result = schema.safeParse({ amount: -1 })
    if (result.success) throw new Error('expected failure')
    const err = zodToPesafyError(result.error, 'STK')
    expect(err.code).toBe('VALIDATION_ERROR')
    expect(err.message).toContain('STK validation failed')
    expect(err.message).toContain('amount')
  })

  it('parseWithSchema returns parsed data on success', () => {
    expect(parseWithSchema(schema, { amount: 10 })).toEqual({ amount: 10 })
  })

  it('parseWithSchema throws PesafyError on failure', () => {
    expect(() => parseWithSchema(schema, { amount: 0 })).toThrowError(/validation failed/i)
  })

  it('safeParseWithSchema returns success branch', () => {
    const out = safeParseWithSchema(schema, { amount: 5 })
    expect(out.success).toBe(true)
    if (out.success) expect(out.data.amount).toBe(5)
  })

  it('safeParseWithSchema returns error branch', () => {
    const out = safeParseWithSchema(schema, {})
    expect(out.success).toBe(false)
    if (!out.success) expect(out.error.code).toBe('VALIDATION_ERROR')
  })
})
