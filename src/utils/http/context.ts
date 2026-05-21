import type { IdempotencyManager } from '../../core/idempotency'

export interface HttpContext {
  idempotency?: IdempotencyManager
}

let currentContext: HttpContext | undefined

/** Set HTTP context for the current async scope (used by Mpesa client). */
export function runWithHttpContext<T>(ctx: HttpContext, fn: () => T): T {
  const prev = currentContext
  currentContext = ctx
  try {
    return fn()
  } finally {
    currentContext = prev
  }
}

export function getHttpContext(): HttpContext | undefined {
  return currentContext
}

/** Run async work with HTTP context (idempotency manager, etc.). */
export async function runWithHttpContextAsync<T>(
  ctx: HttpContext,
  fn: () => Promise<T>,
): Promise<T> {
  const prev = currentContext
  currentContext = ctx
  try {
    return await fn()
  } finally {
    currentContext = prev
  }
}
