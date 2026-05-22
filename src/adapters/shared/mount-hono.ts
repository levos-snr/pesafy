import { Hono as HonoApp, type Context, type Hono } from 'hono'
import { Mpesa } from '../../mpesa'
import { PesafyError } from '../../utils/errors'
import { createRouteHandlers } from './handlers'
import { ROUTE_DEFINITIONS, getRoutePaths } from './route-definitions'

/** All paths mounted by this adapter (parity anchor). */
export const HONO_ROUTE_PATHS = getRoutePaths()
import type { HandlerContext, HandlerResult, MpesaAdapterConfig } from './types'

function getIP(c: Context): string {
  return (
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ??
    c.req.header('cf-connecting-ip') ??
    c.req.header('x-real-ip') ??
    ''
  )
}

function sendErr(c: Context, err: unknown): Response {
  if (err instanceof PesafyError) {
    return c.json(
      { ok: false, error: err.code, message: err.message },
      (err.statusCode ?? 400) as 400 | 401 | 403 | 404 | 422 | 429 | 500,
    )
  }
  return c.json({ ok: false, error: 'INTERNAL_ERROR', message: 'Unexpected error' }, 500)
}

function sendHandlerResult(c: Context, result: HandlerResult, routeId: string): Response {
  if (routeId === 'health') {
    return c.json(result.body)
  }
  if (result.type === 'daraja') {
    return c.json(result.body)
  }
  return c.json({ ok: true, data: result.body })
}

async function buildContext(c: Context, routeId: string): Promise<HandlerContext> {
  const needsRaw = routeId === 'stk.callback' || routeId === 'c2b.validation'
  if (needsRaw) {
    const rawBody = await c.req.text()
    return {
      body: JSON.parse(rawBody) as unknown,
      rawBody,
      requestIP: getIP(c),
      getHeader: (name) => c.req.header(name),
    }
  }
  const body =
    c.req.method === 'GET' ? undefined : ((await c.req.json().catch(() => ({}))) as unknown)
  return {
    body,
    requestIP: getIP(c),
    getHeader: (name) => c.req.header(name),
  }
}

/**
 * Creates a Hono app with all M-PESA routes mounted via shared handlers.
 */
export function mountHonoRoutes(config: MpesaAdapterConfig): Hono {
  const app = new HonoApp()
  const mpesa = new Mpesa(config)
  const handlers = createRouteHandlers(mpesa, config)

  app.use('*', async (c, next) => {
    c.set('mpesa', mpesa)
    await next()
  })

  for (const route of ROUTE_DEFINITIONS) {
    const handler = handlers[route.id]
    const run = async (c: Context) => {
      try {
        const ctx = await buildContext(c, route.id)
        const result = await handler(ctx)
        return sendHandlerResult(c, result, route.id)
      } catch (e) {
        return sendErr(c, e)
      }
    }

    switch (route.method) {
      case 'GET':
        app.get(route.path, run)
        break
      case 'POST':
        app.post(route.path, run)
        break
      case 'PATCH':
        app.patch(route.path, run)
        break
      case 'DELETE':
        app.delete(route.path, run)
        break
    }
  }

  return app
}
