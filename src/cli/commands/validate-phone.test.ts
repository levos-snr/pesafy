import { describe, expect, it } from 'vitest'
import { cmdValidatePhone } from './validate-phone'
import type { CliContext } from '../lib/context'

describe('cli validate-phone', () => {
  it('normalises 07XXXXXXXX to 254', async () => {
    const logs: string[] = []
    const orig = console.log
    console.log = (...args: unknown[]) => logs.push(args.join(' '))
    try {
      await cmdValidatePhone({ args: ['0712345678'], json: false, env: {} })
    } finally {
      console.log = orig
    }
    expect(logs.some((l) => l.includes('254712345678'))).toBe(true)
  })
})
