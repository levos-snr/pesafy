import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { verifyWebhook, verifyWebhookHMAC } from '../src/mpesa/webhooks/signature-verifier'

describe('webhook HMAC verification', () => {
  const secret = 'test-webhook-secret'
  const payload = '{"Body":{"stkCallback":{"ResultCode":0}}}'

  function sign(body: string): string {
    return createHmac('sha256', secret).update(body).digest('hex')
  }

  it('verifyWebhookHMAC accepts valid signature', async () => {
    const sig = sign(payload)
    expect(await verifyWebhookHMAC(payload, sig, secret)).toBe(true)
  })

  it('verifyWebhookHMAC rejects invalid signature', async () => {
    expect(await verifyWebhookHMAC(payload, 'deadbeef', secret)).toBe(false)
  })

  it('verifyWebhook requires IP by default', async () => {
    const result = await verifyWebhook({
      requestIP: '196.201.214.200',
    })
    expect(result.valid).toBe(true)
    expect(result.ipValid).toBe(true)
  })

  it('verifyWebhook rejects unknown IP', async () => {
    const result = await verifyWebhook({
      requestIP: '1.2.3.4',
    })
    expect(result.valid).toBe(false)
    expect(result.ipValid).toBe(false)
  })

  it('verifyWebhook validates HMAC when secret provided', async () => {
    const sig = sign(payload)
    const ok = await verifyWebhook({
      requestIP: '196.201.214.200',
      secret,
      signature: sig,
      rawBody: payload,
    })
    expect(ok.valid).toBe(true)
    expect(ok.hmacValid).toBe(true)
  })

  it('verifyWebhook fails when requireHMAC but missing signature', async () => {
    const result = await verifyWebhook({
      requestIP: '196.201.214.200',
      secret,
      requireHMAC: true,
    })
    expect(result.valid).toBe(false)
    expect(result.hmacValid).toBe(false)
  })
})
