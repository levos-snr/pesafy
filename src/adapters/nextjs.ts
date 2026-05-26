/**
 * @file src/adapters/nextjs.ts
 * Next.js App Router adapter for pesafy.
 *
 * Usage (catch-all):
 *   // app/api/mpesa/[[...route]]/route.ts
 *   export const { POST, GET, PATCH, DELETE } = createMpesaHandlers(config)
 */

import { Mpesa } from '../mpesa'
import { PesafyError } from '../utils/errors'
import { createRouteHandlers } from './shared/handlers'
import {
  createDispatchHandler,
  createMpesaHandlersFromDispatch,
  type MpesaHandlers,
} from './shared/mount-nextjs'
import type { RouteOperationId } from './shared/route-definitions'
import type {
  HandlerContext,
  MpesaAdapterConfig,
  StkFailurePayload,
  StkSuccessPayload,
} from './shared/types'

export type MpesaNextConfig = MpesaAdapterConfig
export type { StkSuccessPayload, StkFailurePayload, MpesaHandlers }

type RouteHandler = (req: Request, ctx?: { params?: Record<string, string> }) => Promise<Response>

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function sendErr(error: unknown): Response {
  if (error instanceof PesafyError) {
    return json({ ok: false, error: error.code, message: error.message }, error.statusCode ?? 400)
  }
  return json({ ok: false, error: 'INTERNAL_ERROR', message: 'Unexpected error' }, 500)
}

function getIP(req: Request): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    req.headers.get('cf-connecting-ip') ??
    req.headers.get('x-real-ip') ??
    ''
  )
}

async function buildContext(req: Request, routeId: RouteOperationId): Promise<HandlerContext> {
  const needsRaw = routeId === 'stk.callback' || routeId === 'c2b.validation'
  if (needsRaw) {
    const rawBody = await req.text()
    return {
      body: JSON.parse(rawBody) as unknown,
      rawBody,
      requestIP: getIP(req),
      getHeader: (name) => req.headers.get(name) ?? undefined,
    }
  }
  return {
    body: await req.json(),
    requestIP: getIP(req),
    getHeader: (name) => req.headers.get(name) ?? undefined,
  }
}

function createSingleRouteHandler(
  config: MpesaNextConfig,
  routeId: RouteOperationId,
): RouteHandler {
  const mpesa = new Mpesa(config)
  const handlers = createRouteHandlers(mpesa, config)

  return async (req) => {
    try {
      const ctx = await buildContext(req, routeId)
      const result = await handlers[routeId](ctx)
      if (routeId === 'health' || result.type === 'daraja') {
        return json(result.body)
      }
      return json({ ok: true, data: result.body })
    } catch (e) {
      return sendErr(e)
    }
  }
}

export const createStkPushHandler = (config: MpesaNextConfig) =>
  createSingleRouteHandler(config, 'stk.push')
export const createStkQueryHandler = (config: MpesaNextConfig) =>
  createSingleRouteHandler(config, 'stk.query')
export const createStkCallbackHandler = (config: MpesaNextConfig) =>
  createSingleRouteHandler(config, 'stk.callback')
export const createC2BValidationHandler = (config: MpesaNextConfig) =>
  createSingleRouteHandler(config, 'c2b.validation')
export const createC2BConfirmationHandler = (config: MpesaNextConfig) =>
  createSingleRouteHandler(config, 'c2b.confirmation')
export const createBalanceResultHandler = (config: MpesaNextConfig) =>
  createSingleRouteHandler(config, 'balance.result')
export const createReversalResultHandler = (config: MpesaNextConfig) =>
  createSingleRouteHandler(config, 'reversal.result')
export const createB2BCallbackHandler = (config: MpesaNextConfig) =>
  createSingleRouteHandler(config, 'b2b.callback')
export const createB2CResultHandler = (config: MpesaNextConfig) =>
  createSingleRouteHandler(config, 'b2c.result')
export const createTaxResultHandler = (config: MpesaNextConfig) =>
  createSingleRouteHandler(config, 'tax.result')
export const createB2CDisbursementResultHandler = (config: MpesaNextConfig) =>
  createSingleRouteHandler(config, 'b2c.disburse.result')
export const createTxStatusResultHandler = (config: MpesaNextConfig) =>
  createSingleRouteHandler(config, 'txStatus.result')

export { createDispatchHandler }

export function createMpesaHandlers(config: MpesaNextConfig): MpesaHandlers {
  return createMpesaHandlersFromDispatch(config)
}

export { createMpesaHandlers as createMpesaNextHandlers }
