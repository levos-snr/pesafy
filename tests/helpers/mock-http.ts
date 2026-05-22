import { vi } from 'vitest'

/** Standard vi.mock factory for src/utils/http — use before importing modules that call Daraja. */
export function mockHttpModule() {
  vi.mock('../../src/utils/http', () => ({
    httpRequest: vi.fn(),
    withDarajaHttp: <T>(opts: T) => opts,
  }))
}

/** Register mock relative to a file under src/ (e.g. mpesa/stk-push). */
export function mockHttpFrom(relativeToSrc: string) {
  const depth = relativeToSrc.split('/').filter(Boolean).length
  const prefix = '../'.repeat(depth + 1)
  vi.mock(`${prefix}utils/http`, () => ({
    httpRequest: vi.fn(),
    withDarajaHttp: <T>(opts: T) => opts,
  }))
}

export { vi }
