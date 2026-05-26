import { PesafyError } from '../../utils/errors'

export function resolveUrl(
  explicit: string | undefined,
  override: string | undefined,
  fallback: string | undefined,
  label: string,
): string {
  // Use || (not ??) so that an empty-string explicit value falls through
  // to a non-empty override or fallback, matching the test contract:
  //   resolveUrl('', 'https://override.co', undefined, 'url') → 'https://override.co'
  const resolved = explicit || override || fallback || ''
  if (!resolved) {
    throw new PesafyError({
      code: 'VALIDATION_ERROR',
      message: `${label} is required. Set it in config or include it in the request body.`,
    })
  }
  return resolved
}

export function fireHook(fn: (() => Promise<void>) | undefined, label: string): void {
  if (!fn) return
  fn().catch((err) => console.error(`[pesafy] ${label} hook error:`, err))
}
