import { describe, expect, it, vi } from 'vitest'
import { cmdTxStatus } from './mpesa-api'

vi.mock('../lib/mpesa-from-env', () => ({
  mpesaFromEnv: vi.fn(async () => ({
    transactionStatus: vi.fn(async () => ({
      OriginatorConversationID: 'o',
      ConversationID: 'c',
      ResponseCode: '0',
      ResponseDescription: 'ok',
    })),
  })),
}))

describe('cli mpesa-api commands', () => {
  it('cmdTxStatus prints json output', async () => {
    const logs: string[] = []
    const orig = console.log
    console.log = (...args: unknown[]) => logs.push(args.join(' '))
    try {
      await cmdTxStatus({
        args: ['--tx', 'ABC123'],
        json: true,
        env: {
          MPESA_CONSUMER_KEY: 'k',
          MPESA_CONSUMER_SECRET: 's',
          MPESA_ENVIRONMENT: 'sandbox',
          MPESA_INITIATOR_NAME: 'i',
          MPESA_INITIATOR_PASSWORD: 'p',
          MPESA_CERTIFICATE_PATH: 'cert.cer',
          MPESA_RESULT_URL: 'https://example.com/r',
          MPESA_QUEUE_TIMEOUT_URL: 'https://example.com/q',
          MPESA_SHORTCODE: '600000',
        },
      })
    } finally {
      console.log = orig
    }
    expect(logs.some((l) => l.includes('OriginatorConversationID'))).toBe(true)
  })
})
