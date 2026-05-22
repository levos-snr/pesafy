import { Mpesa } from '../../mpesa'
import { PesafyError } from '../../utils/errors'
import { createRouteHandlers } from './handlers'
import { ROUTE_DEFINITIONS, getRoutePaths, type RouteOperationId } from './route-definitions'

/** All paths dispatched by this adapter (parity anchor). */
export const NEXTJS_ROUTE_PATHS = getRoutePaths()
import type { HandlerContext, HandlerResult, MpesaAdapterConfig } from './types'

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

function sendHandlerResult(result: HandlerResult, routeId: RouteOperationId): Response {
  if (routeId === 'health') {
    return json(result.body)
  }
  if (result.type === 'daraja') {
    return json(result.body)
  }
  return json({ ok: true, data: result.body })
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
  const body = req.method === 'GET' ? undefined : ((await req.json().catch(() => ({}))) as unknown)
  return {
    body,
    requestIP: getIP(req),
    getHeader: (name) => req.headers.get(name) ?? undefined,
  }
}

const PATH_TO_ROUTE = new Map(ROUTE_DEFINITIONS.map((route) => [route.path, route] as const))

export interface MpesaHandlers {
  POST: RouteHandler
  GET: RouteHandler
  PATCH: RouteHandler
  DELETE: RouteHandler
}

/**
 * Returns a dispatch function that routes requests by pathname using shared handlers.
 * Use with createMpesaHandlers for catch-all Next.js routes.
 */
export function createDispatchHandler(mpesa: Mpesa, config: MpesaAdapterConfig): RouteHandler {
  const handlers = createRouteHandlers(mpesa, config)

  return async (req) => {
    const url = new URL(req.url)
    const path = url.pathname.replace(/^.*?(\/mpesa\/.*)$/, '$1').replace(/\/$/, '')
    const route = PATH_TO_ROUTE.get(path)

    if (!route) {
      return json({ ok: false, error: 'NOT_FOUND', message: `No handler for ${path}` }, 404)
    }

    if (route.method !== req.method) {
      return json(
        {
          ok: false,
          error: 'METHOD_NOT_ALLOWED',
          message: `${req.method} not allowed for ${path}`,
        },
        405,
      )
    }

    try {
      const ctx = await buildContext(req, route.id)
      const result = await handlers[route.id](ctx)
      return sendHandlerResult(result, route.id)
    } catch (e) {
      return sendErr(e)
    }
  }
}

/**
 * Creates all route handlers as a single catch-all for Next.js App Router.
 */
export function createMpesaHandlersFromDispatch(config: MpesaAdapterConfig): MpesaHandlers {
  const mpesa = new Mpesa(config)
  const dispatch = createDispatchHandler(mpesa, config)

  return {
    POST: dispatch,
    GET: dispatch,
    PATCH: dispatch,
    DELETE: dispatch,
  }
}
