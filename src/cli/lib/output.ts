export const C = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  white: '\x1b[37m',
}

export const g = (s: string) => `${C.green}${s}${C.reset}`
export const y = (s: string) => `${C.yellow}${s}${C.reset}`
export const r = (s: string) => `${C.red}${s}${C.reset}`
export const b = (s: string) => `${C.bold}${s}${C.reset}`
export const c = (s: string) => `${C.cyan}${s}${C.reset}`
export const dim = (s: string) => `${C.dim}${s}${C.reset}`

export const EXIT_OK = 0
export const EXIT_ERROR = 1
export const EXIT_CONFIG = 2

export function printJson(data: unknown): void {
  console.log(JSON.stringify(data, null, 2))
}
