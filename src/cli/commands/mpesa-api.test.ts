import { describe, expect, it, vi } from 'vitest'
import {
  cmdB2bCheckout,
  cmdB2cDisburse,
  cmdB2cPayment,
  cmdBills,
  cmdQrGenerate,
  cmdTaxRemit,
  cmdTxStatus,
} from './mpesa-api'

const baseEnv = {
  MPESA_CONSUMER_KEY: 'k',
  MPESA_CONSUMER_SECRET: 's',
  MPESA_ENVIRONMENT: 'sandbox',
  MPESA_INITIATOR_NAME: 'i',
  MPESA_INITIATOR_PASSWORD: 'p',
  MPESA_CERTIFICATE_PATH: 'cert.cer',
  MPESA_RESULT_URL: 'https://example.com/r',
  MPESA_QUEUE_TIMEOUT_URL: 'https://example.com/q',
  MPESA_SHORTCODE: '600000',
  MPESA_CALLBACK_URL: 'https://example.com/cb',
}

const mpesaMock = {
  transactionStatus: vi.fn(async () => ({ ResponseCode: '0' })),
  b2cPayment: vi.fn(async () => ({ ResponseCode: '0' })),
  b2cDisbursement: vi.fn(async () => ({ ResponseCode: '0' })),
  b2bExpressCheckout: vi.fn(async () => ({ ResponseCode: '0' })),
  remitTax: vi.fn(async () => ({ ResponseCode: '0' })),
  generateDynamicQR: vi.fn(async () => ({ QRCode: 'x' })),
  billManagerOptIn: vi.fn(async () => ({ ok: true })),
  sendInvoice: vi.fn(async () => ({ ok: true })),
  sendBulkInvoices: vi.fn(async () => ({ ok: true })),
  reconcilePayment: vi.fn(async () => ({ ok: true })),
}

vi.mock('../lib/mpesa-from-env', () => ({
  mpesaFromEnv: vi.fn(async () => mpesaMock),
}))

vi.mock('../lib/context', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/context')>()
  return { ...actual, prompt: vi.fn(async () => 'prompted-id') }
})

function captureLogs(fn: () => Promise<void>): Promise<string[]> {
  const logs: string[] = []
  const orig = console.log
  console.log = (...args: unknown[]) => logs.push(args.join(' '))
  return fn()
    .then(() => logs)
    .finally(() => {
      console.log = orig
    })
}

describe('cli mpesa-api commands', () => {
  it('cmdTxStatus prints json output', async () => {
    const logs = await captureLogs(() =>
      cmdTxStatus({ args: ['--tx', 'ABC123'], json: true, env: baseEnv }),
    )
    expect(logs.some((l) => l.includes('ResponseCode'))).toBe(true)
    expect(mpesaMock.transactionStatus).toHaveBeenCalledWith(
      expect.objectContaining({ transactionId: 'ABC123' }),
    )
  })

  it('cmdB2cPayment uses flags and text output', async () => {
    const logs = await captureLogs(() =>
      cmdB2cPayment({
        args: ['--amount', '10', '--phone', '254712345678'],
        json: false,
        env: baseEnv,
      }),
    )
    expect(logs.some((l) => l.includes('B2C payment'))).toBe(true)
    expect(mpesaMock.b2cPayment).toHaveBeenCalled()
  })

  it('cmdB2cDisburse prompts for originator when missing', async () => {
    await cmdB2cDisburse({ args: ['--amount', '10', '254712345678'], json: true, env: baseEnv })
    expect(mpesaMock.b2cDisbursement).toHaveBeenCalledWith(
      expect.objectContaining({ originatorConversationId: 'prompted-id' }),
    )
  })

  it('cmdB2bCheckout submits checkout', async () => {
    await cmdB2bCheckout({ args: ['--amount', '100'], json: true, env: baseEnv })
    expect(mpesaMock.b2bExpressCheckout).toHaveBeenCalled()
  })

  it('cmdTaxRemit prompts for PRN when missing', async () => {
    await cmdTaxRemit({ args: ['--amount', '50'], json: true, env: baseEnv })
    expect(mpesaMock.remitTax).toHaveBeenCalledWith(
      expect.objectContaining({ accountReference: 'prompted-id' }),
    )
  })

  it('cmdQrGenerate parses JSON body arg', async () => {
    await cmdQrGenerate({
      args: [
        JSON.stringify({
          MerchantName: 'Shop',
          RefNo: '1',
          Amount: 1,
          TrxCode: 'PB',
          CPI: '174379',
        }),
      ],
      json: true,
      env: baseEnv,
    })
    expect(mpesaMock.generateDynamicQR).toHaveBeenCalled()
  })

  it('cmdBills dispatches subcommands', async () => {
    await cmdBills({ args: ['optin', '{}'], json: true, env: baseEnv })
    await cmdBills({ args: ['invoice', '{}'], json: true, env: baseEnv })
    await cmdBills({ args: ['bulk', '{}'], json: true, env: baseEnv })
    await cmdBills({ args: ['reconcile', '{}'], json: true, env: baseEnv })
    expect(mpesaMock.billManagerOptIn).toHaveBeenCalled()
    expect(mpesaMock.sendInvoice).toHaveBeenCalled()
    expect(mpesaMock.sendBulkInvoices).toHaveBeenCalled()
    expect(mpesaMock.reconcilePayment).toHaveBeenCalled()
  })

  it('cmdBills prints usage on unknown subcommand', async () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation((() => {}) as never)
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    await cmdBills({ args: ['unknown'], json: false, env: baseEnv })
    expect(err).toHaveBeenCalled()
    expect(exit).toHaveBeenCalledWith(1)
    exit.mockRestore()
    err.mockRestore()
  })
})
