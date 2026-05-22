/**
 * @file src/adapters/hono.ts
 * Hono adapter for pesafy — works on Node.js, Bun, Deno, and Cloudflare Workers.
 *
 * Usage:
 *   import { Hono } from 'hono'
 *   import { createMpesaHono } from 'pesafy/adapters/hono'
 *
 *   const app = new Hono()
 *   app.route('/api', createMpesaHono(config))
 */

import { type Hono, type MiddlewareHandler } from 'hono'
import { Mpesa } from '../mpesa'
import { mountHonoRoutes } from './shared/mount-hono'
import type { MpesaAdapterConfig, StkFailurePayload, StkSuccessPayload } from './shared/types'

export type MpesaHonoConfig = MpesaAdapterConfig
export type { StkSuccessPayload, StkFailurePayload }

/**
 * Creates a Hono app with all M-PESA routes.
 * Mount it on your main app with `app.route('/api', createMpesaHono(config))`.
 */
export function createMpesaHono(config: MpesaHonoConfig): Hono {
  return mountHonoRoutes(config)
}

export { createMpesaHono as createMpesaHonoRouter }

/**
 * Returns a Hono middleware that injects an Mpesa instance into context.
 */
export function mpesaMiddleware(config: MpesaHonoConfig): MiddlewareHandler {
  const mpesa = new Mpesa(config)
  return async (c, next) => {
    c.set('mpesa', mpesa)
    await next()
  }
}

declare module 'hono' {
  interface ContextVariableMap {
    mpesa: Mpesa
  }
}
