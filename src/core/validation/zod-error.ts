import type { ZodError, ZodSchema } from 'zod'
import { PesafyError } from '../../utils/errors'

/** Map Zod validation failures to PesafyError. */
export function zodToPesafyError(error: ZodError, label = 'Request'): PesafyError {
  const issues = error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
  return new PesafyError({
    code: 'VALIDATION_ERROR',
    message: `${label} validation failed: ${issues}`,
    cause: error,
  })
}

/** Parse with Zod; throw PesafyError on failure. */
export function parseWithSchema<T>(schema: ZodSchema<T>, data: unknown, label?: string): T {
  const result = schema.safeParse(data)
  if (!result.success) throw zodToPesafyError(result.error, label)
  return result.data
}

/** Safe parse — returns null on failure. */
export function safeParseWithSchema<T>(
  schema: ZodSchema<T>,
  data: unknown,
): { success: true; data: T } | { success: false; error: PesafyError } {
  const result = schema.safeParse(data)
  if (result.success) return { success: true, data: result.data }
  return { success: false, error: zodToPesafyError(result.error) }
}
