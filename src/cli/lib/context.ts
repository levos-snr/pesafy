import { createInterface } from 'node:readline'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { loadEnv, applyEnvOverride } from './env'
import { dim } from './output'

export interface CliContext {
  args: string[]
  json: boolean
  env: Record<string, string>
}

export function createCliContext(argv: string[]): CliContext {
  const args: string[] = []
  let json = false
  let envFile: string | undefined
  let envOverride: 'sandbox' | 'production' | undefined

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--json') json = true
    else if (a === '--env-file' && argv[i + 1]) envFile = argv[++i]
    else if (a === '--env' && argv[i + 1]) {
      const v = argv[++i]
      if (v === 'sandbox' || v === 'production') envOverride = v
    } else args.push(a ?? '')
  }

  const env = applyEnvOverride(loadEnv(envFile), envOverride)
  return { args, json, env }
}

export function getPkgVersion(): string {
  try {
    const pkgPath = resolve(new URL('../../package.json', import.meta.url).pathname)
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8')) as { version: string }
    return pkg.version
  } catch {
    return 'unknown'
  }
}

export function prompt(question: string, defaultVal = ''): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const displayDefault = defaultVal ? dim(` [${defaultVal}]`) : ''
  return new Promise((resolve) => {
    rl.question(`${question}${displayDefault}: `, (answer) => {
      rl.close()
      resolve(answer.trim() || defaultVal)
    })
  })
}
