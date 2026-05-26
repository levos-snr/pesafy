#!/usr/bin/env node

import { C, dim, r } from './lib/output'
import { createCliContext, getPkgVersion } from './lib/context'
import {
  cmdBalance,
  cmdDoctor,
  cmdEncrypt,
  cmdHelp,
  cmdInit,
  cmdRegisterC2BUrls,
  cmdReversal,
  cmdSimulateC2B,
  cmdStkPush,
  cmdStkQuery,
  cmdToken,
  cmdValidatePhone,
  cmdVersion,
} from './commands/legacy'
import {
  cmdB2bCheckout,
  cmdB2cDisburse,
  cmdB2cPayment,
  cmdBills,
  cmdQrGenerate,
  cmdTaxRemit,
  cmdTxStatus,
} from './commands/mpesa-api'

const GLOBAL_FLAGS = new Set(['--json', '--env-file', '--env'])

async function main(): Promise<void> {
  const rawArgv = process.argv.slice(2)
  const globalArgv: string[] = []
  let command = 'help'
  const commandArgs: string[] = []

  for (let i = 0; i < rawArgv.length; i++) {
    const a = rawArgv[i]!
    if (GLOBAL_FLAGS.has(a)) {
      globalArgv.push(a)
      if (a === '--env-file' || a === '--env') globalArgv.push(rawArgv[++i] ?? '')
      continue
    }
    if (command === 'help' && !a.startsWith('--')) {
      command = a
      continue
    }
    commandArgs.push(a)
  }

  const ctx = createCliContext([...globalArgv, ...commandArgs])

  const banner = `${C.cyan}${C.bold}  pesafy${C.reset} ${dim(`v${getPkgVersion()}`)}${C.reset}`
  process.stdout.write(`\n${banner}\n`)

  const cmds: Record<string, (c: typeof ctx) => Promise<void>> = {
    init: cmdInit,
    doctor: cmdDoctor,
    token: cmdToken,
    encrypt: cmdEncrypt,
    'validate-phone': cmdValidatePhone,
    'stk-push': cmdStkPush,
    'stk-query': cmdStkQuery,
    balance: cmdBalance,
    'register-c2b-urls': cmdRegisterC2BUrls,
    'simulate-c2b': cmdSimulateC2B,
    reversal: cmdReversal,
    'tx-status': cmdTxStatus,
    'b2c-payment': cmdB2cPayment,
    'b2c-disburse': cmdB2cDisburse,
    'b2b-checkout': cmdB2bCheckout,
    'tax-remit': cmdTaxRemit,
    'qr-generate': cmdQrGenerate,
    bills: cmdBills,
    version: cmdVersion,
    help: cmdHelp,
    '--help': cmdHelp,
    '-h': cmdHelp,
    '--version': cmdVersion,
    '-v': cmdVersion,
  }

  const handler = cmds[command]
  if (!handler) {
    console.error(r(`✖  Unknown command: "${command}"`))
    console.error(dim('  Run: npx pesafy help'))
    process.exit(1)
  }

  try {
    await handler(ctx)
  } catch (e) {
    console.error(r(`\n✖  Unhandled error: ${(e as Error).message}\n`))
    if (process.env['PESAFY_DEBUG']) console.error(e)
    process.exit(1)
  }
}

void main()
