import { describe, expect, it, vi } from 'vitest'
import { cmdValidatePhone } from './validate-phone'

vi.mock('../lib/context', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/context')>()
  return { ...actual, prompt: vi.fn(async () => '0712345678') }
})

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

  it('prompts when phone arg is missing', async () => {
    const logs: string[] = []
    const orig = console.log
    console.log = (...args: unknown[]) => logs.push(args.join(' '))
    try {
      await cmdValidatePhone({ args: [], json: false, env: {} })
    } finally {
      console.log = orig
    }
    expect(logs.some((l) => l.includes('254712345678'))).toBe(true)
  })

  it('exits on invalid phone', async () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation((() => {}) as never)
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    await cmdValidatePhone({ args: ['bad'], json: false, env: {} })
    expect(exit).toHaveBeenCalledWith(1)
    exit.mockRestore()
    err.mockRestore()
  })
})
