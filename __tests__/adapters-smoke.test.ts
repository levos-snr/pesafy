import { describe, expect, it, vi } from 'vitest'

vi.mock('../src/mpesa/webhooks/signature-verifier', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/mpesa/webhooks/signature-verifier')>()
  return {
    ...actual,
    verifyWebhookIP: vi.fn(() => true),
    verifyWebhook: vi.fn(() => ({ valid: true, ipValid: true, hmacValid: true, errors: [] })),
  }
})

describe('adapter smoke', () => {
  it('express adapter module loads', async () => {
    const mod = await import('../src/adapters/express')
    expect(mod.createMpesaExpressRouter).toBeTypeOf('function')
  })

  it('hono adapter module loads', async () => {
    const mod = await import('../src/adapters/hono')
    expect(mod.createMpesaHono).toBeTypeOf('function')
  })
})
