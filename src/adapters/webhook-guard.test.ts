import { beforeEach, describe, expect, it, vi } from 'vitest'
import { guardWebhookRequest } from './webhook-guard'

vi.mock('../mpesa/webhooks/signature-verifier', () => ({
  verifyWebhook: vi.fn(),
}))

import { verifyWebhook } from '../mpesa/webhooks/signature-verifier'

describe('guardWebhookRequest', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns true when verification passes', async () => {
    vi.mocked(verifyWebhook).mockResolvedValue({
      valid: true,
      ipValid: true,
      hmacValid: true,
      errors: [],
    })
    const ok = await guardWebhookRequest('196.201.214.200', '{}', () => undefined, {})
    expect(ok).toBe(true)
    expect(verifyWebhook).toHaveBeenCalledWith(
      expect.objectContaining({ requestIP: '196.201.214.200', rawBody: '{}' }),
    )
  })

  it('returns false and logs when verification fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.mocked(verifyWebhook).mockResolvedValue({
      valid: false,
      ipValid: false,
      hmacValid: true,
      errors: ['IP not allowed'],
    })
    const ok = await guardWebhookRequest('127.0.0.1', undefined, () => undefined, {
      skipIPCheck: false,
    })
    expect(ok).toBe(false)
    expect(warn).toHaveBeenCalledWith('[pesafy] Webhook verification failed:', 'IP not allowed')
    warn.mockRestore()
  })

  it('forwards signature header variants and config', async () => {
    vi.mocked(verifyWebhook).mockResolvedValue({
      valid: true,
      ipValid: true,
      hmacValid: true,
      errors: [],
    })
    const getHeader = vi
      .fn()
      .mockImplementation((name: string) =>
        name.toLowerCase() === 'x-safaricom-signature' ? 'sig' : undefined,
      )
    await guardWebhookRequest('1.2.3.4', 'raw', getHeader, {
      webhookSecret: 'secret',
      requireHMAC: true,
      signatureHeader: 'X-Safaricom-Signature',
      skipIPCheck: true,
    })
    expect(verifyWebhook).toHaveBeenCalledWith(
      expect.objectContaining({
        secret: 'secret',
        requireHMAC: true,
        signature: 'sig',
        skipIPCheck: true,
      }),
    )
  })
})
