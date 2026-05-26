import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyEnvOverride, getBaseUrl, loadEnv, requireEnv } from './env'

const tmpDir = join(process.cwd(), '.tmp-cli-env-test')

describe('cli env', () => {
  afterEach(() => {
    if (existsSync(tmpDir)) rmSync(tmpDir, { recursive: true, force: true })
    vi.restoreAllMocks()
  })

  it('loadEnv parses key=value pairs', () => {
    mkdirSync(tmpDir, { recursive: true })
    const envPath = join(tmpDir, '.env')
    writeFileSync(envPath, 'MPESA_CONSUMER_KEY=abc\n# comment\nMPESA_ENVIRONMENT=sandbox\n')
    expect(loadEnv(envPath)).toEqual({
      MPESA_CONSUMER_KEY: 'abc',
      MPESA_ENVIRONMENT: 'sandbox',
    })
  })

  it('applyEnvOverride sets MPESA_ENVIRONMENT', () => {
    expect(applyEnvOverride({}, 'production')).toEqual({ MPESA_ENVIRONMENT: 'production' })
  })

  it('getBaseUrl returns sandbox by default', () => {
    expect(getBaseUrl({})).toBe('https://sandbox.safaricom.co.ke')
    expect(getBaseUrl({ MPESA_ENVIRONMENT: 'production' })).toBe('https://api.safaricom.co.ke')
  })

  it('requireEnv exits when keys missing', () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation((() => {}) as typeof process.exit)
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    requireEnv({}, 'MPESA_CONSUMER_KEY')
    expect(exit).toHaveBeenCalledWith(2)
    exit.mockRestore()
    err.mockRestore()
  })
})
