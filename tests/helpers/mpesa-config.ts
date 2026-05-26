/**
 * Test-only M-PESA configuration factories.
 *
 * ⚠️  All values are FAKE sandbox placeholders.
 *     None of these credentials can make real Daraja API calls.
 */

import type { MpesaConfig } from '../../src/mpesa/types.ts'

// ── Base URLs ─────────────────────────────────────────────────────────────────

export const SANDBOX_BASE = 'https://sandbox.safaricom.co.ke'
export const PRODUCTION_BASE = 'https://api.safaricom.co.ke'

// ── Shared test constants ─────────────────────────────────────────────────────

export const TEST_CONSUMER_KEY = 'test-consumer-key'
export const TEST_CONSUMER_SECRET = 'test-consumer-secret'

/** Safaricom's publicly documented sandbox short code. */
export const TEST_SHORTCODE = '174379'

/**
 * Safaricom's publicly documented sandbox passkey.
 * This is intentionally published by Safaricom in their developer docs
 * and is NOT a secret — it only works against the sandbox environment.
 */
export const TEST_PASSKEY = 'bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919'

// ── Config factories ──────────────────────────────────────────────────────────

/**
 * Return a fresh sandbox `MpesaConfig` (new object every call — safe to mutate).
 */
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

/**
 * Return a production-shaped config for tests that exercise production URLs.
 * Credentials are still fake.
 */
export function productionMpesaConfig(overrides: Partial<MpesaConfig> = {}): MpesaConfig {
  return {
    consumerKey: 'test-consumer-key-production',
    consumerSecret: 'test-consumer-secret-production',
    environment: 'production',
    lipaNaMpesaShortCode: '123456',
    lipaNaMpesaPassKey: TEST_PASSKEY,
    ...overrides,
  }
}

/**
 * Config preset for adapter and CLI tests that need callback / result URLs.
 * Includes `skipIPCheck: true` so webhook tests don't fail on localhost IPs.
 */
export function adapterTestConfig(
  callbackUrl = 'https://example.com/api/mpesa/callback',
): MpesaConfig & {
  callbackUrl: string
  resultUrl: string
  queueTimeoutUrl: string
  skipIPCheck: boolean
} {
  return {
    ...sandboxMpesaConfig(),
    callbackUrl,
    resultUrl: 'https://example.com/api/mpesa/result',
    queueTimeoutUrl: 'https://example.com/api/mpesa/timeout',
    skipIPCheck: true,
  }
}

/**
 * Generic builder — start from sandbox defaults and apply any overrides.
 * Prefer this in tests that only care about one or two fields.
 *
 * @example
 *   const cfg = buildConfig({ lipaNaMpesaShortCode: '000000' })
 */
export function buildConfig(overrides: Partial<MpesaConfig>): MpesaConfig {
  return sandboxMpesaConfig(overrides)
}

// ── Env variable map (for CLI tests) ─────────────────────────────────────────

/**
 * Env-variable key-value map matching what `loadEnv` reads in the CLI.
 * Use with `vi.stubEnv()` in CLI command tests.
 *
 * @example
 *   beforeEach(() => {
 *     for (const [k, v] of Object.entries(SANDBOX_ENV)) vi.stubEnv(k, v)
 *   })
 *   afterEach(() => vi.unstubAllEnvs())
 */
export const SANDBOX_ENV: Record<string, string> = {
  MPESA_CONSUMER_KEY: TEST_CONSUMER_KEY,
  MPESA_CONSUMER_SECRET: TEST_CONSUMER_SECRET,
  MPESA_ENVIRONMENT: 'sandbox',
  MPESA_SHORTCODE: TEST_SHORTCODE,
  MPESA_PASSKEY: TEST_PASSKEY,
  MPESA_CALLBACK_URL: 'https://example.com/api/mpesa/callback',
  MPESA_RESULT_URL: 'https://example.com/api/mpesa/result',
  MPESA_TIMEOUT_URL: 'https://example.com/api/mpesa/timeout',
}

export const PRODUCTION_ENV: Record<string, string> = {
  ...SANDBOX_ENV,
  MPESA_CONSUMER_KEY: 'test-consumer-key-production',
  MPESA_CONSUMER_SECRET: 'test-consumer-secret-production',
  MPESA_ENVIRONMENT: 'production',
  MPESA_SHORTCODE: '123456',
}

// ── Phone number constants ────────────────────────────────────────────────────

/** Safaricom sandbox test MSISDN (publicly documented). */
export const TEST_PHONE_SAFARICOM = '254712345678'
export const TEST_PHONE_LOCAL = '0712345678'
export const TEST_PHONE_INTERNATIONAL = '+254712345678'

/** Airtel number — useful for validating Safaricom-only phone checks. */
export const TEST_PHONE_NON_SAFARICOM = '254733000000'
