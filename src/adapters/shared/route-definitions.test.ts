/**
 * Tests for src/adapters/shared/route-definitions.ts
 *
 * Covers:
 *  - ROUTE_DEFINITIONS array structure and invariants
 *  - getRoutePaths helper
 *  - RouteOperationId uniqueness
 *  - Webhook flag accuracy
 *  - HTTP method validity
 */

import { describe, it, expect } from 'vitest'
import {
  ROUTE_DEFINITIONS,
  getRoutePaths,
  type RouteDefinition,
  type HttpMethod,
  type RouteOperationId,
} from './route-definitions'

// ─── ROUTE_DEFINITIONS shape ──────────────────────────────────────────────────

describe('ROUTE_DEFINITIONS', () => {
  it('is a non-empty array', () => {
    expect(Array.isArray(ROUTE_DEFINITIONS)).toBe(true)
    expect(ROUTE_DEFINITIONS.length).toBeGreaterThan(0)
  })

  it('every entry has a non-empty id', () => {
    for (const route of ROUTE_DEFINITIONS) {
      expect(typeof route.id).toBe('string')
      expect(route.id.length).toBeGreaterThan(0)
    }
  })

  it('every entry has a valid HTTP method', () => {
    const validMethods: HttpMethod[] = ['GET', 'POST', 'PATCH', 'DELETE']
    for (const route of ROUTE_DEFINITIONS) {
      expect(validMethods).toContain(route.method)
    }
  })

  it('every path starts with /mpesa/', () => {
    for (const route of ROUTE_DEFINITIONS) {
      expect(route.path).toMatch(/^\/mpesa\//)
    }
  })

  it('every path starts with a leading slash', () => {
    for (const route of ROUTE_DEFINITIONS) {
      expect(route.path.startsWith('/')).toBe(true)
    }
  })

  it('no path has a trailing slash', () => {
    for (const route of ROUTE_DEFINITIONS) {
      expect(route.path.endsWith('/')).toBe(false)
    }
  })

  it('route ids are unique', () => {
    const ids = ROUTE_DEFINITIONS.map((r) => r.id)
    const unique = new Set(ids)
    expect(unique.size).toBe(ids.length)
  })

  it('webhook field is either true or undefined (never false)', () => {
    for (const route of ROUTE_DEFINITIONS) {
      expect(route.webhook === true || route.webhook === undefined).toBe(true)
    }
  })
})

// ─── Specific route presence ──────────────────────────────────────────────────

describe('required routes are present', () => {
  const byId = Object.fromEntries(ROUTE_DEFINITIONS.map((r) => [r.id, r]))

  const cases: Array<{ id: RouteOperationId; method: HttpMethod; path: string; webhook?: true }> = [
    { id: 'health', method: 'GET', path: '/mpesa/health' },
    { id: 'stk.push', method: 'POST', path: '/mpesa/stk/push' },
    { id: 'stk.query', method: 'POST', path: '/mpesa/stk/query' },
    { id: 'stk.callback', method: 'POST', path: '/mpesa/stk/callback', webhook: true },
    { id: 'c2b.register', method: 'POST', path: '/mpesa/c2b/register' },
    { id: 'c2b.simulate', method: 'POST', path: '/mpesa/c2b/simulate' },
    { id: 'c2b.validation', method: 'POST', path: '/mpesa/c2b/validation', webhook: true },
    { id: 'c2b.confirmation', method: 'POST', path: '/mpesa/c2b/confirmation', webhook: true },
    { id: 'balance.query', method: 'POST', path: '/mpesa/balance/query' },
    { id: 'balance.result', method: 'POST', path: '/mpesa/balance/result', webhook: true },
    { id: 'qr.generate', method: 'POST', path: '/mpesa/qr/generate' },
    { id: 'reversal.request', method: 'POST', path: '/mpesa/reversal/request' },
    { id: 'reversal.result', method: 'POST', path: '/mpesa/reversal/result', webhook: true },
    { id: 'txStatus.query', method: 'POST', path: '/mpesa/tx-status/query' },
    { id: 'txStatus.result', method: 'POST', path: '/mpesa/tx-status/result', webhook: true },
    { id: 'tax.remit', method: 'POST', path: '/mpesa/tax/remit' },
    { id: 'tax.result', method: 'POST', path: '/mpesa/tax/result', webhook: true },
    { id: 'b2b.checkout', method: 'POST', path: '/mpesa/b2b/checkout' },
    { id: 'b2b.callback', method: 'POST', path: '/mpesa/b2b/callback', webhook: true },
    { id: 'b2c.payment', method: 'POST', path: '/mpesa/b2c/payment' },
    { id: 'b2c.result', method: 'POST', path: '/mpesa/b2c/result', webhook: true },
    { id: 'b2c.disburse', method: 'POST', path: '/mpesa/b2c/disburse' },
    {
      id: 'b2c.disburse.result',
      method: 'POST',
      path: '/mpesa/b2c/disburse/result',
      webhook: true,
    },
    { id: 'bills.optin', method: 'POST', path: '/mpesa/bills/optin' },
    { id: 'bills.optin.patch', method: 'PATCH', path: '/mpesa/bills/optin' },
    { id: 'bills.invoice', method: 'POST', path: '/mpesa/bills/invoice' },
    { id: 'bills.invoice.delete', method: 'DELETE', path: '/mpesa/bills/invoice' },
    { id: 'bills.invoice.bulk', method: 'POST', path: '/mpesa/bills/invoice/bulk' },
    { id: 'bills.invoice.bulk.delete', method: 'DELETE', path: '/mpesa/bills/invoice/bulk' },
    { id: 'bills.reconcile', method: 'POST', path: '/mpesa/bills/reconcile' },
  ]

  for (const expected of cases) {
    it(`${expected.id} → ${expected.method} ${expected.path}${expected.webhook ? ' (webhook)' : ''}`, () => {
      const route = byId[expected.id] as RouteDefinition | undefined
      expect(route).toBeDefined()
      expect(route!.method).toBe(expected.method)
      expect(route!.path).toBe(expected.path)
      if (expected.webhook) {
        expect(route!.webhook).toBe(true)
      } else {
        expect(route!.webhook).toBeUndefined()
      }
    })
  }
})

// ─── Webhook routes ───────────────────────────────────────────────────────────

describe('webhook routes', () => {
  const webhookRoutes = ROUTE_DEFINITIONS.filter((r) => r.webhook === true)
  const nonWebhookRoutes = ROUTE_DEFINITIONS.filter((r) => !r.webhook)

  it('there are at least 10 webhook routes', () => {
    expect(webhookRoutes.length).toBeGreaterThanOrEqual(10)
  })

  it('all webhook routes use POST', () => {
    for (const route of webhookRoutes) {
      expect(route.method).toBe('POST')
    }
  })

  it('webhook routes all end with /callback, /result, /validation, or /confirmation', () => {
    const pattern = /(callback|result|validation|confirmation)$/
    for (const route of webhookRoutes) {
      expect(route.path).toMatch(pattern)
    }
  })

  it('non-webhook routes do not end with those webhook suffixes', () => {
    const webhookSuffix = /(callback|result|validation|confirmation)$/
    for (const route of nonWebhookRoutes) {
      expect(route.path).not.toMatch(webhookSuffix)
    }
  })
})

// ─── Bills routes use correct non-POST methods ────────────────────────────────

describe('bills routes HTTP methods', () => {
  const bills = ROUTE_DEFINITIONS.filter((r) => r.path.startsWith('/mpesa/bills/'))

  it('bills.optin is POST', () => {
    expect(bills.find((r) => r.id === 'bills.optin')?.method).toBe('POST')
  })

  it('bills.optin.patch is PATCH', () => {
    expect(bills.find((r) => r.id === 'bills.optin.patch')?.method).toBe('PATCH')
  })

  it('bills.invoice.delete is DELETE', () => {
    expect(bills.find((r) => r.id === 'bills.invoice.delete')?.method).toBe('DELETE')
  })

  it('bills.invoice.bulk.delete is DELETE', () => {
    expect(bills.find((r) => r.id === 'bills.invoice.bulk.delete')?.method).toBe('DELETE')
  })
})

// ─── getRoutePaths ────────────────────────────────────────────────────────────

describe('getRoutePaths', () => {
  it('returns an array of the same length as ROUTE_DEFINITIONS', () => {
    expect(getRoutePaths().length).toBe(ROUTE_DEFINITIONS.length)
  })

  it('without prefix returns paths identical to route.path', () => {
    const paths = getRoutePaths()
    for (let i = 0; i < ROUTE_DEFINITIONS.length; i++) {
      expect(paths[i]).toBe(ROUTE_DEFINITIONS[i]!.path)
    }
  })

  it('with prefix prepends to every path', () => {
    const paths = getRoutePaths('/v1')
    for (let i = 0; i < ROUTE_DEFINITIONS.length; i++) {
      expect(paths[i]).toBe(`/v1${ROUTE_DEFINITIONS[i]!.path}`)
    }
  })

  it('with empty-string prefix is identical to no prefix', () => {
    expect(getRoutePaths('')).toEqual(getRoutePaths())
  })

  it('all returned paths still start with /', () => {
    for (const path of getRoutePaths()) {
      expect(path.startsWith('/')).toBe(true)
    }
  })

  it('prefix paths also start with /', () => {
    for (const path of getRoutePaths('/api')) {
      expect(path.startsWith('/')).toBe(true)
    }
  })

  it('contains /mpesa/health', () => {
    expect(getRoutePaths()).toContain('/mpesa/health')
  })

  it('contains /mpesa/stk/push', () => {
    expect(getRoutePaths()).toContain('/mpesa/stk/push')
  })

  it('prefixed result includes /v2/mpesa/health', () => {
    expect(getRoutePaths('/v2')).toContain('/v2/mpesa/health')
  })

  it('returns a new array on each call (no shared reference)', () => {
    const a = getRoutePaths()
    const b = getRoutePaths()
    expect(a).not.toBe(b)
  })
})

// ─── Path uniqueness per method ───────────────────────────────────────────────

describe('path + method combinations', () => {
  it('no two routes share the same method + path combination', () => {
    const seen = new Set<string>()
    for (const route of ROUTE_DEFINITIONS) {
      const key = `${route.method}:${route.path}`
      expect(seen.has(key)).toBe(false)
      seen.add(key)
    }
  })
})
