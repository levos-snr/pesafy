import { describe, expect, it } from 'vitest'
import * as pesafy from './index'

describe('package entry (src/index.ts)', () => {
  it('exports Mpesa and core Daraja constants', () => {
    expect(pesafy.Mpesa).toBeTypeOf('function')
    expect(pesafy.DARAJA_BASE_URLS.sandbox).toContain('safaricom')
    expect(pesafy.PesafyError).toBeTypeOf('function')
  })

  it('exports webhook helpers and SAFARICOM_IPS', () => {
    expect(pesafy.verifyWebhookIP).toBeTypeOf('function')
    expect(pesafy.SAFARICOM_IPS.length).toBeGreaterThan(0)
  })

  it('exports STK and C2B surface', () => {
    expect(pesafy.registerC2BUrls).toBeTypeOf('function')
    expect(pesafy.simulateC2B).toBeTypeOf('function')
  })
})
