import { describe, expect, it } from 'vitest'
import { PesafyError, createError, isPesafyError } from './index'

describe('PesafyError', () => {
  it('exposes code, statusCode, requestId, and retryable', () => {
    const err = new PesafyError({
      code: 'API_ERROR',
      message: 'failed',
      statusCode: 400,
      requestId: 'req-1',
      retryable: false,
    })
    expect(err.code).toBe('API_ERROR')
    expect(err.statusCode).toBe(400)
    expect(err.requestId).toBe('req-1')
    expect(err.retryable).toBe(false)
    expect(err.name).toBe('PesafyError')
  })

  it('defaults retryable for network-like codes', () => {
    expect(new PesafyError({ code: 'NETWORK_ERROR', message: 'x' }).retryable).toBe(true)
    expect(new PesafyError({ code: 'TIMEOUT', message: 'x' }).retryable).toBe(true)
    expect(new PesafyError({ code: 'RATE_LIMITED', message: 'x' }).retryable).toBe(true)
    expect(new PesafyError({ code: 'REQUEST_FAILED', message: 'x' }).retryable).toBe(true)
    expect(new PesafyError({ code: 'VALIDATION_ERROR', message: 'x' }).retryable).toBe(false)
  })

  it('isValidation and isAuth classify codes', () => {
    const validation = new PesafyError({ code: 'VALIDATION_ERROR', message: 'x' })
    expect(validation.isValidation).toBe(true)
    expect(validation.isAuth).toBe(false)

    const auth = new PesafyError({ code: 'AUTH_FAILED', message: 'x' })
    expect(auth.isAuth).toBe(true)
    expect(auth.isValidation).toBe(false)

    const creds = new PesafyError({ code: 'INVALID_CREDENTIALS', message: 'x' })
    expect(creds.isAuth).toBe(true)
  })

  it('toJSON omits response and cause', () => {
    const json = new PesafyError({
      code: 'API_ERROR',
      message: 'bad',
      statusCode: 500,
      requestId: 'r1',
    }).toJSON()
    expect(json).toEqual({
      name: 'PesafyError',
      code: 'API_ERROR',
      message: 'bad',
      statusCode: 500,
      requestId: 'r1',
      retryable: false,
    })
  })
})

describe('createError / isPesafyError', () => {
  it('createError returns PesafyError instance', () => {
    const err = createError({ code: 'HTTP_ERROR', message: 'oops' })
    expect(err).toBeInstanceOf(PesafyError)
  })

  it('isPesafyError narrows unknown errors', () => {
    expect(isPesafyError(new PesafyError({ code: 'API_ERROR', message: 'x' }))).toBe(true)
    expect(isPesafyError(new Error('x'))).toBe(false)
    expect(isPesafyError(null)).toBe(false)
  })
})
