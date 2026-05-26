import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SANDBOX_ENV } from '../../../tests/helpers/mpesa-config'

vi.mock('node:fs', () => ({
  existsSync: vi.fn(() => true),
}))

vi.mock('node:fs/promises', () => ({
  readFile: vi.fn(async () => '-----BEGIN CERTIFICATE-----\nMOCK\n-----END CERTIFICATE-----'),
}))

vi.mock('../../core/encryption', () => ({
  encryptSecurityCredential: vi.fn(() => 'encrypted-cred'),
}))

vi.mock('../../mpesa', () => ({
  Mpesa: vi.fn(function MpesaMock(this: unknown, config: unknown) {
    return { config }
  }),
}))

import { existsSync } from 'node:fs'
import { Mpesa } from '../../mpesa'
import { mpesaFromEnv } from './mpesa-from-env'

describe('mpesaFromEnv', () => {
  beforeEach(() => {
    vi.mocked(existsSync).mockReturnValue(true)
  })

  it('builds sandbox Mpesa from env', async () => {
    const client = await mpesaFromEnv(SANDBOX_ENV)
    expect(Mpesa).toHaveBeenCalledWith(
      expect.objectContaining({
        consumerKey: SANDBOX_ENV.MPESA_CONSUMER_KEY,
        environment: 'sandbox',
      }),
    )
    expect(client).toHaveProperty('config')
  })

  it('adds initiator credentials when requireInitiator is true', async () => {
    await mpesaFromEnv(
      {
        ...SANDBOX_ENV,
        MPESA_INITIATOR_NAME: 'api',
        MPESA_INITIATOR_PASSWORD: 'pass',
        MPESA_CERTIFICATE_PATH: 'cert.cer',
      },
      { requireInitiator: true },
    )
    expect(Mpesa).toHaveBeenCalledWith(
      expect.objectContaining({
        initiatorName: 'api',
        securityCredential: 'encrypted-cred',
      }),
    )
  })

  it('exits when certificate file is missing', async () => {
    vi.mocked(existsSync).mockReturnValue(false)
    const exit = vi.spyOn(process, 'exit').mockImplementation((() => {}) as never)
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    await mpesaFromEnv(
      {
        ...SANDBOX_ENV,
        MPESA_INITIATOR_NAME: 'api',
        MPESA_INITIATOR_PASSWORD: 'pass',
        MPESA_CERTIFICATE_PATH: 'missing.cer',
      },
      { requireInitiator: true },
    )
    expect(exit).toHaveBeenCalled()
    exit.mockRestore()
    err.mockRestore()
  })
})
