import { describe, expect, it, vi } from 'vitest'

vi.mock('../utils/http', () => ({
  httpRequest: vi.fn(),
  withDarajaHttp: <T>(opts: T) => opts,
}))

import { Mpesa, DARAJA_BASE_URLS } from './index'
import { sandboxMpesaConfig } from '../../tests/helpers/mpesa-config'

describe('mpesa module entry (src/mpesa/index.ts)', () => {
  it('exports Mpesa client', () => {
    const mpesa = new Mpesa(sandboxMpesaConfig())
    expect(mpesa).toBeInstanceOf(Mpesa)
    expect(mpesa.idempotencyManager).toBeDefined()
  })

  it('exposes Daraja base URLs', () => {
    expect(DARAJA_BASE_URLS.production).toContain('api.safaricom')
  })

  it('delegates stkPush to underlying API', async () => {
    const mpesa = new Mpesa(sandboxMpesaConfig())
    expect(typeof mpesa.stkPush).toBe('function')
    expect(typeof mpesa.registerC2BUrls).toBe('function')
    expect(typeof mpesa.accountBalance).toBe('function')
  })
})
