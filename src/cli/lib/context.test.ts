import { describe, expect, it, vi } from 'vitest'

const readFileSyncMock = vi.fn(() => JSON.stringify({ version: '0.1.0' }))

vi.mock('node:fs', () => ({
  readFileSync: (...args: unknown[]) => readFileSyncMock(...args),
}))

vi.mock('node:readline', () => ({
  createInterface: vi.fn(() => ({
    question: (_q: string, cb: (answer: string) => void) => cb('  typed  '),
    close: vi.fn(),
  })),
}))

vi.mock('./env', () => ({
  loadEnv: vi.fn(() => ({ MPESA_CONSUMER_KEY: 'from-file' })),
  applyEnvOverride: vi.fn((env: Record<string, string>, override?: string) =>
    override ? { ...env, MPESA_ENVIRONMENT: override } : env,
  ),
}))

import { createCliContext, getPkgVersion } from './context'

describe('createCliContext', () => {
  it('parses --json, --env-file, --env, and positional args', () => {
    const ctx = createCliContext([
      'tx-status',
      '--json',
      '--env-file',
      '.env.test',
      '--env',
      'production',
      '--tx',
      'ABC',
    ])
    expect(ctx.json).toBe(true)
    expect(ctx.args).toEqual(['tx-status', '--tx', 'ABC'])
    expect(ctx.env.MPESA_CONSUMER_KEY).toBe('from-file')
    expect(ctx.env.MPESA_ENVIRONMENT).toBe('production')
  })

  it('ignores invalid --env values', () => {
    const ctx = createCliContext(['--env', 'staging', 'help'])
    expect(ctx.args).toEqual(['help'])
    expect(ctx.env.MPESA_ENVIRONMENT).toBeUndefined()
  })
})

describe('getPkgVersion', () => {
  it('returns a non-empty version string', () => {
    expect(getPkgVersion()).toMatch(/^\d+\.\d+\.\d+$|^unknown$/)
  })

  it('returns unknown when package.json cannot be read', () => {
    readFileSyncMock.mockImplementationOnce(() => {
      throw new Error('missing')
    })
    expect(getPkgVersion()).toBe('unknown')
  })
})

describe('prompt', () => {
  it('resolves trimmed user input', async () => {
    const { prompt } = await import('./context')
    await expect(prompt('Question')).resolves.toBe('typed')
  })
})
