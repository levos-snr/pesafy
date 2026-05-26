import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { EXIT_CONFIG } from './output'

export function loadEnv(envFile?: string): Record<string, string> {
  const envPath = resolve(process.cwd(), envFile ?? '.env')
  if (!existsSync(envPath)) return {}
  const lines = readFileSync(envPath, 'utf-8').split('\n')
  const env: Record<string, string> = {}
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    const val = trimmed
      .slice(eq + 1)
      .trim()
      .replace(/^["']|["']$/g, '')
    env[key] = val
  }
  return env
}

export function applyEnvOverride(
  env: Record<string, string>,
  override?: 'sandbox' | 'production',
): Record<string, string> {
  if (!override) return env
  return { ...env, MPESA_ENVIRONMENT: override }
}

export function requireEnv(env: Record<string, string>, ...keys: string[]): void {
  const missing = keys.filter((k) => !env[k])
  if (missing.length) {
    console.error(`✖  Missing env vars: ${missing.join(', ')}`)
    console.error('  Run: npx pesafy init')
    process.exit(EXIT_CONFIG)
  }
}

export function getBaseUrl(env: Record<string, string>): string {
  return env['MPESA_ENVIRONMENT'] === 'production'
    ? 'https://api.safaricom.co.ke'
    : 'https://sandbox.safaricom.co.ke'
}
