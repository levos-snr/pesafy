export type RouteOperationId =
  | 'stk.push'
  | 'stk.query'
  | 'stk.callback'
  | 'c2b.register'
  | 'c2b.simulate'
  | 'c2b.validation'
  | 'c2b.confirmation'
  | 'balance.query'
  | 'balance.result'
  | 'qr.generate'
  | 'reversal.request'
  | 'reversal.result'
  | 'txStatus.query'
  | 'txStatus.result'
  | 'tax.remit'
  | 'tax.result'
  | 'b2b.checkout'
  | 'b2b.callback'
  | 'b2c.payment'
  | 'b2c.result'
  | 'b2c.disburse'
  | 'b2c.disburse.result'
  | 'bills.optin'
  | 'bills.optin.patch'
  | 'bills.invoice'
  | 'bills.invoice.delete'
  | 'bills.invoice.bulk'
  | 'bills.invoice.bulk.delete'
  | 'bills.reconcile'
  | 'health'

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE'

export interface RouteDefinition {
  id: RouteOperationId
  method: HttpMethod
  path: string
  /**
   * True for every inbound Daraja webhook/callback/result endpoint.
   * Used by adapters to:
   *   1. Run guardWebhookRequest before processing (handled in handlers.ts).
   *   2. Capture the raw request body for HMAC verification before JSON parsing.
   */
  webhook?: boolean
}

export const ROUTE_DEFINITIONS: RouteDefinition[] = [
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
  { id: 'b2c.disburse.result', method: 'POST', path: '/mpesa/b2c/disburse/result', webhook: true },
  { id: 'bills.optin', method: 'POST', path: '/mpesa/bills/optin' },
  { id: 'bills.optin.patch', method: 'PATCH', path: '/mpesa/bills/optin' },
  { id: 'bills.invoice', method: 'POST', path: '/mpesa/bills/invoice' },
  { id: 'bills.invoice.delete', method: 'DELETE', path: '/mpesa/bills/invoice' },
  { id: 'bills.invoice.bulk', method: 'POST', path: '/mpesa/bills/invoice/bulk' },
  { id: 'bills.invoice.bulk.delete', method: 'DELETE', path: '/mpesa/bills/invoice/bulk' },
  { id: 'bills.reconcile', method: 'POST', path: '/mpesa/bills/reconcile' },
  { id: 'health', method: 'GET', path: '/mpesa/health' },
]

/** Base paths (no routePrefix) for all adapter routes. */
export function getRoutePaths(prefix = ''): string[] {
  return ROUTE_DEFINITIONS.map((r) => `${prefix}${r.path}`)
}
