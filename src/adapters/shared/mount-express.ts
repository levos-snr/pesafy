import express, {
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
  type Router,
} from 'express'
import { Mpesa } from '../../mpesa'
import { PesafyError } from '../../utils/errors'
import { createRouteHandlers } from './handlers'
import { ROUTE_DEFINITIONS, getRoutePaths } from './route-definitions'

/** All paths mounted by this adapter (parity anchor). */
export const EXPRESS_ROUTE_PATHS = getRoutePaths()
import type { HandlerContext, HandlerResult, MpesaAdapterConfig } from './types'

function getIP(req: Request): string {
  return (
    (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim() ?? req.ip ?? ''
  )
}

function getRawBody(req: Request): string | undefined {
  const raw = (req as Request & { rawBody?: string | Buffer }).rawBody
  if (typeof raw === 'string') return raw
  if (raw instanceof Buffer) return raw.toString('utf8')
  if (req.body !== undefined) return JSON.stringify(req.body)
  return undefined
}

function sendHandlerResult(res: Response, result: HandlerResult, routeId: string): void {
  if (routeId === 'health') {
    res.json(result.body)
    return
  }
  if (result.type === 'daraja') {
    res.json(result.body)
    return
  }
  res.json({ ok: true, data: result.body })
}

function sendError(res: Response, error: unknown): void {
  if (res.headersSent) return
  if (error instanceof PesafyError) {
    res.status(error.statusCode ?? 400).json({
      ok: false,
      error: error.code,
      message: error.message,
    })
    return
  }
  res.status(500).json({ ok: false, error: 'INTERNAL_ERROR', message: 'Unexpected server error' })
}

function buildContext(req: Request): HandlerContext {
  const rawBody = getRawBody(req)
  return {
    body: req.body,
    ...(rawBody !== undefined ? { rawBody } : {}),
    requestIP: getIP(req),
    getHeader: (name) => {
      const v = req.headers[name.toLowerCase()]
      return Array.isArray(v) ? v[0] : v
    },
  }
}

function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>,
): RequestHandler {
  return (req, res, next) => {
    fn(req, res, next).catch((err) => {
      if (!res.headersSent) sendError(res, err)
      else next(err)
    })
  }
}

/**
 * Mounts all M-PESA routes on an Express Router using shared handlers.
 */
export function mountExpressRoutes(
  mpesa: Mpesa,
  config: MpesaAdapterConfig,
  router?: Router,
): Router {
  const r: Router = router ?? express.Router()
  const prefix = config.routePrefix ?? ''
  const handlers = createRouteHandlers(mpesa, config)

  const register =
    (method: 'get' | 'post' | 'patch' | 'delete') =>
    (path: string, ...handlers: RequestHandler[]) => {
      r[method](path, ...handlers)
    }

  for (const route of ROUTE_DEFINITIONS) {
    const path = `${prefix}${route.path}`
    const handler = handlers[route.id]
    const method = route.method.toLowerCase() as 'get' | 'post' | 'patch' | 'delete'

    register(method)(
      path,
      asyncHandler(async (req, res) => {
        const result = await handler(buildContext(req))
        sendHandlerResult(res, result, route.id)
      }),
    )
  }

  return r
}
