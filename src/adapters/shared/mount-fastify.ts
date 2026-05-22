import type { FastifyInstance, FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import fp from 'fastify-plugin'
import { Mpesa } from '../../mpesa'
import { PesafyError } from '../../utils/errors'
import { createRouteHandlers } from './handlers'
import { ROUTE_DEFINITIONS, getRoutePaths } from './route-definitions'

/** All paths mounted by this adapter (parity anchor). */
export const FASTIFY_ROUTE_PATHS = getRoutePaths()
import type { HandlerContext, HandlerResult, MpesaAdapterConfig } from './types'

function getIP(req: FastifyRequest): string {
  const xff = req.headers['x-forwarded-for']
  if (typeof xff === 'string') return xff.split(',')[0]?.trim() ?? ''
  return req.ip ?? ''
}

function getRawBody(req: FastifyRequest): string | undefined {
  const raw = (req as { rawBody?: string }).rawBody
  if (typeof raw === 'string') return raw
  if (req.body !== undefined) return JSON.stringify(req.body)
  return undefined
}

function sendErr(reply: FastifyReply, err: unknown): FastifyReply {
  if (err instanceof PesafyError) {
    return reply
      .status(err.statusCode ?? 400)
      .send({ ok: false, error: err.code, message: err.message })
  }
  return reply.status(500).send({ ok: false, error: 'INTERNAL_ERROR', message: 'Unexpected error' })
}

function sendHandlerResult(
  reply: FastifyReply,
  result: HandlerResult,
  routeId: string,
): FastifyReply | unknown {
  if (routeId === 'health') {
    return reply.send(result.body)
  }
  if (result.type === 'daraja') {
    return reply.send(result.body)
  }
  return reply.send({ ok: true, data: result.body })
}

function buildContext(req: FastifyRequest): HandlerContext {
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

const mpesaPlugin: FastifyPluginAsync<MpesaAdapterConfig> = async (
  app: FastifyInstance,
  config: MpesaAdapterConfig,
) => {
  const mpesa = new Mpesa(config)
  const prefix = config.routePrefix ?? ''
  const handlers = createRouteHandlers(mpesa, config)

  app.decorate('mpesa', mpesa)

  for (const route of ROUTE_DEFINITIONS) {
    const path = `${prefix}${route.path}`
    const handler = handlers[route.id]

    app.route({
      method: route.method,
      url: path,
      handler: async (req, reply) => {
        try {
          const result = await handler(buildContext(req))
          return sendHandlerResult(reply, result, route.id)
        } catch (e) {
          return sendErr(reply, e)
        }
      },
    })
  }
}

export const registerMpesaRoutes = fp(mpesaPlugin, {
  fastify: '>=4.0.0',
  name: 'pesafy-mpesa',
})
