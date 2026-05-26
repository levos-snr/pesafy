import { describe, expect, it } from 'vitest'
import {
  ROUTE_DEFINITIONS,
  type RouteOperationId,
} from '../../src/adapters/shared/route-definitions'
import { createRouteHandlers } from '../../src/adapters/shared/handlers'
import { Mpesa } from '../../src/mpesa'
import { adapterTestConfig } from '../helpers/mpesa-config'

describe('adapter route parity', () => {
  it('defines 30 canonical routes', () => {
    expect(ROUTE_DEFINITIONS).toHaveLength(30)
    const ids = ROUTE_DEFINITIONS.map((r) => r.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('createRouteHandlers exposes every operation id', () => {
    const mpesa = new Mpesa(adapterTestConfig())
    const handlers = createRouteHandlers(mpesa, adapterTestConfig())
    for (const route of ROUTE_DEFINITIONS) {
      expect(handlers[route.id], `missing handler for ${route.id}`).toBeTypeOf('function')
    }
  })

  it('health handler returns environment metadata', async () => {
    const mpesa = new Mpesa(adapterTestConfig())
    const handlers = createRouteHandlers(mpesa, adapterTestConfig())
    const result = await handlers.health({
      body: {},
      requestIP: '127.0.0.1',
      getHeader: () => undefined,
    })
    expect(result.body).toMatchObject({ ok: true, environment: 'sandbox' })
  })
})
