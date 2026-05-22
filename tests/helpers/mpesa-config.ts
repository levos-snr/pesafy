import type { MpesaConfig } from '../../src/mpesa/types'

export const SANDBOX_BASE = 'https://sandbox.safaricom.co.ke'
export const PRODUCTION_BASE = 'https://api.safaricom.co.ke'

export const TEST_CONSUMER_KEY = 'test-consumer-key'
export const TEST_CONSUMER_SECRET = 'test-consumer-secret'
export const TEST_SHORTCODE = '174379'
export const TEST_PASSKEY = 'test-passkey'

export function sandboxMpesaConfig(overrides: Partial<MpesaConfig> = {}): MpesaConfig {
  return {
    consumerKey: TEST_CONSUMER_KEY,
    consumerSecret: TEST_CONSUMER_SECRET,
    environment: 'sandbox',
    lipaNaMpesaShortCode: TEST_SHORTCODE,
    lipaNaMpesaPassKey: TEST_PASSKEY,
    ...overrides,
  }
}

export function adapterTestConfig(callbackUrl = 'https://example.com/api/mpesa/callback') {
  return {
    ...sandboxMpesaConfig(),
    callbackUrl,
    resultUrl: 'https://example.com/api/mpesa/result',
    queueTimeoutUrl: 'https://example.com/api/mpesa/timeout',
    skipIPCheck: true,
  }
}
