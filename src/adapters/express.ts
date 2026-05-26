/**
 * @file src/adapters/express.ts
 * Express adapter for pesafy — full M-PESA Daraja surface.
 *
 * Usage:
 *   import express from 'express'
 *   import { createMpesaRouter } from 'pesafy/adapters/express'
 *
 *   const app = express()
 *   app.use(express.json())
 *   app.use(createMpesaRouter(config))
 */

import express, { type Router } from 'express'
import { Mpesa } from '../mpesa'
import { mountExpressRoutes } from './shared/mount-express'
import type { MpesaAdapterConfig, StkFailurePayload, StkSuccessPayload } from './shared/types'

export type MpesaExpressConfig = MpesaAdapterConfig
export type { StkSuccessPayload, StkFailurePayload }

/**
 * Creates an Express Router with all M-PESA Daraja routes mounted.
 *
 * @example
 * import express from 'express'
 * import { createMpesaRouter } from 'pesafy/adapters/express'
 *
 * const app = express()
 * app.use(express.json())
 * app.use('/api', createMpesaRouter({
 *   consumerKey: process.env.MPESA_CONSUMER_KEY!,
 *   consumerSecret: process.env.MPESA_CONSUMER_SECRET!,
 *   environment: 'sandbox',
 *   callbackUrl: 'https://example.com/api/mpesa/stk/callback',
 *   lipaNaMpesaShortCode: '174379',
 *   lipaNaMpesaPassKey: process.env.MPESA_PASSKEY!,
 * }))
 */
export function createMpesaRouter(config: MpesaExpressConfig, router?: Router): Router {
  const mpesa = new Mpesa(config)
  return mountExpressRoutes(mpesa, config, router ?? express.Router())
}

export { createMpesaRouter as createMpesaExpressRouter }

export function createMpesaExpressClient(config: MpesaExpressConfig) {
  return { mpesa: new Mpesa(config) }
}
