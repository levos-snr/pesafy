import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { verifyWebhook, verifyWebhookHMAC } from '../src/mpesa/webhooks/signature-verifier'

describe('webhook HMAC verification', () => {
  const secret = 'test-webhook-secret'
  const payload = '{"Body":{"stkCallback":{"ResultCode":0}}}'

  function sign(body: string): string {
    return createHmac('sha256', secret).update(body).digest('hex')
  }

  it('verifyWebhookHMAC accepts valid signature', () => {
    const sig = sign(payload)
    expect(verifyWebhookHMAC(payload, sig, secret)).toBe(true)
  })

  it('verifyWebhookHMAC rejects invalid signature', () => {
    expect(verifyWebhookHMAC(payload, 'deadbeef', secret)).toBe(false)
  })

  it('verifyWebhook requires IP by default', () => {
    const result = verifyWebhook({
      requestIP: '196.201.214.200',
    })
    expect(result.valid).toBe(true)
    expect(result.ipValid).toBe(true)
  })

  it('verifyWebhook rejects unknown IP', () => {
    const result = verifyWebhook({
      requestIP: '1.2.3.4',
    })
    expect(result.valid).toBe(false)
    expect(result.ipValid).toBe(false)
  })

  it('verifyWebhook validates HMAC when secret provided', () => {
    const sig = sign(payload)
    const ok = verifyWebhook({
      requestIP: '196.201.214.200',
      secret,
      signature: sig,
      rawBody: payload,
    })
    expect(ok.valid).toBe(true)
    expect(ok.hmacValid).toBe(true)
  })

  it('verifyWebhook fails when requireHMAC but missing signature', () => {
    const result = verifyWebhook({
      requestIP: '196.201.214.200',
      secret,
      requireHMAC: true,
    })
    expect(result.valid).toBe(false)
    expect(result.hmacValid).toBe(false)
  })
})
