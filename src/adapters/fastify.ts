/**
 * @file src/adapters/fastify.ts
 * Fastify adapter for pesafy — full M-PESA Daraja surface.
 *
 * Usage:
 *   import Fastify from 'fastify'
 *   import { registerMpesaPlugin } from 'pesafy/adapters/fastify'
 *
 *   const app = Fastify()
 *   await app.register(registerMpesaPlugin, config)
 */

import { Mpesa } from '../mpesa'
import { registerMpesaRoutes } from './shared/mount-fastify'
import type { MpesaAdapterConfig, StkFailurePayload, StkSuccessPayload } from './shared/types'

export type MpesaFastifyConfig = MpesaAdapterConfig
export type { StkSuccessPayload, StkFailurePayload }

/**
 * Fastify plugin — register all M-PESA routes.
 * Wrapped with fastify-plugin so decorators are visible to the parent scope.
 */
export const registerMpesaPlugin = registerMpesaRoutes

declare module 'fastify' {
  interface FastifyInstance {
    mpesa: Mpesa
  }
}
