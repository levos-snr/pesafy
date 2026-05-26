import type { CliContext } from '../lib/context'
import { prompt } from '../lib/context'
import { requireEnv } from '../lib/env'
import { mpesaFromEnv } from '../lib/mpesa-from-env'
import { b, g, printJson, r } from '../lib/output'

function getArg(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag)
  return idx !== -1 ? args[idx + 1] : undefined
}

export async function cmdTxStatus(ctx: CliContext): Promise<void> {
  const mpesa = await mpesaFromEnv(ctx.env, { requireInitiator: true })
  requireEnv(ctx.env, 'MPESA_RESULT_URL', 'MPESA_QUEUE_TIMEOUT_URL')
  const partyA = getArg(ctx.args, '--party-a') ?? ctx.args[0] ?? ctx.env['MPESA_SHORTCODE'] ?? ''
  const transactionId = getArg(ctx.args, '--tx') ?? ctx.args[1]
  const result = await mpesa.transactionStatus({
    ...(transactionId ? { transactionId } : {}),
    partyA,
    identifierType: (getArg(ctx.args, '--identifier-type') ?? '4') as '1' | '2' | '4',
    resultUrl: ctx.env['MPESA_RESULT_URL']!,
    queueTimeOutUrl: ctx.env['MPESA_QUEUE_TIMEOUT_URL']!,
  })
  if (ctx.json) printJson(result)
  else console.log(`${g('✔')} Transaction status query submitted\n`, result)
}

export async function cmdB2cPayment(ctx: CliContext): Promise<void> {
  const mpesa = await mpesaFromEnv(ctx.env, { requireInitiator: true })
  requireEnv(ctx.env, 'MPESA_RESULT_URL', 'MPESA_QUEUE_TIMEOUT_URL')
  const amount = Number(getArg(ctx.args, '--amount') ?? ctx.args[0] ?? 0)
  const partyB = getArg(ctx.args, '--phone') ?? ctx.args[1] ?? ''
  const result = await mpesa.b2cPayment({
    commandId: 'BusinessPayToBulk',
    amount,
    partyA: getArg(ctx.args, '--party-a') ?? ctx.env['MPESA_SHORTCODE'] ?? '',
    partyB,
    accountReference: getArg(ctx.args, '--ref') ?? `CLI-${Date.now()}`,
    resultUrl: ctx.env['MPESA_RESULT_URL']!,
    queueTimeOutUrl: ctx.env['MPESA_QUEUE_TIMEOUT_URL']!,
  })
  if (ctx.json) printJson(result)
  else console.log(`${g('✔')} B2C payment submitted\n`, result)
}

export async function cmdB2cDisburse(ctx: CliContext): Promise<void> {
  const mpesa = await mpesaFromEnv(ctx.env, { requireInitiator: true })
  requireEnv(ctx.env, 'MPESA_RESULT_URL', 'MPESA_QUEUE_TIMEOUT_URL')
  const result = await mpesa.b2cDisbursement({
    originatorConversationId:
      getArg(ctx.args, '--originator-id') ?? (await prompt('OriginatorConversationID')),
    commandId: (getArg(ctx.args, '--command') ?? 'BusinessPayment') as
      | 'BusinessPayment'
      | 'SalaryPayment'
      | 'PromotionPayment',
    amount: Number(getArg(ctx.args, '--amount') ?? ctx.args[0] ?? 0),
    partyA: getArg(ctx.args, '--party-a') ?? ctx.env['MPESA_SHORTCODE'] ?? '',
    partyB: getArg(ctx.args, '--phone') ?? ctx.args[1] ?? '',
    remarks: getArg(ctx.args, '--remarks') ?? 'pesafy CLI',
    resultUrl: ctx.env['MPESA_RESULT_URL']!,
    queueTimeOutUrl: ctx.env['MPESA_QUEUE_TIMEOUT_URL']!,
  })
  if (ctx.json) printJson(result)
  else console.log(`${g('✔')} B2C disbursement submitted\n`, result)
}

export async function cmdB2bCheckout(ctx: CliContext): Promise<void> {
  const mpesa = await mpesaFromEnv(ctx.env)
  const result = await mpesa.b2bExpressCheckout({
    primaryShortCode: getArg(ctx.args, '--primary') ?? ctx.env['MPESA_SHORTCODE'] ?? '',
    receiverShortCode: getArg(ctx.args, '--receiver') ?? ctx.env['MPESA_SHORTCODE'] ?? '',
    amount: Number(getArg(ctx.args, '--amount') ?? 0),
    paymentRef: getArg(ctx.args, '--ref') ?? `REF-${Date.now()}`,
    callbackUrl: getArg(ctx.args, '--callback') ?? ctx.env['MPESA_CALLBACK_URL'] ?? '',
    partnerName: getArg(ctx.args, '--partner') ?? 'pesafy',
  })
  if (ctx.json) printJson(result)
  else console.log(`${g('✔')} B2B checkout initiated\n`, result)
}

export async function cmdTaxRemit(ctx: CliContext): Promise<void> {
  const mpesa = await mpesaFromEnv(ctx.env, { requireInitiator: true })
  requireEnv(ctx.env, 'MPESA_RESULT_URL', 'MPESA_QUEUE_TIMEOUT_URL')
  const result = await mpesa.remitTax({
    amount: Number(getArg(ctx.args, '--amount') ?? 0),
    partyA: getArg(ctx.args, '--party-a') ?? ctx.env['MPESA_SHORTCODE'] ?? '',
    accountReference: getArg(ctx.args, '--prn') ?? (await prompt('KRA PRN')),
    resultUrl: ctx.env['MPESA_RESULT_URL']!,
    queueTimeOutUrl: ctx.env['MPESA_QUEUE_TIMEOUT_URL']!,
  })
  if (ctx.json) printJson(result)
  else console.log(`${g('✔')} Tax remittance submitted\n`, result)
}

export async function cmdQrGenerate(ctx: CliContext): Promise<void> {
  const mpesa = await mpesaFromEnv(ctx.env)
  const result = await mpesa.generateDynamicQR(ctx.args[0] ? JSON.parse(ctx.args[0]) : {})
  if (ctx.json) printJson(result)
  else console.log(`${g('✔')} Dynamic QR generated\n`, result)
}

export async function cmdBills(ctx: CliContext): Promise<void> {
  const sub = ctx.args[0]
  const mpesa = await mpesaFromEnv(ctx.env)
  const body = ctx.args[1] ? JSON.parse(ctx.args[1]) : {}

  let result: unknown
  switch (sub) {
    case 'optin':
      result = await mpesa.billManagerOptIn(body)
      break
    case 'invoice':
      result = await mpesa.sendInvoice(body)
      break
    case 'bulk':
      result = await mpesa.sendBulkInvoices(body)
      break
    case 'reconcile':
      result = await mpesa.reconcilePayment(body)
      break
    default:
      console.error(r('Usage: pesafy bills <optin|invoice|bulk|reconcile> [json-body]'))
      process.exit(1)
  }
  if (ctx.json) printJson(result)
  else console.log(`${g('✔')} Bill manager ${sub}\n`, result)
}
