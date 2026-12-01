import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js'

import { copy } from '@/i18n'

import { AppError } from '../AppError'
import { getErrorMessage, toAppError } from '../toAppError'

describe('toAppError', () => {
	it('passes AppError through unchanged', () => {
		const error = new AppError('x', { kind: 'validation', userMessage: 'msg' })
		expect(toAppError(error)).toBe(error)
	})

	it('maps known auth codes to safe messages', () => {
		const result = toAppError(
			new AuthApiError('Invalid login credentials', 400, 'invalid_credentials'),
		)
		expect(result.kind).toBe('authentication')
		expect(result.code).toBe('invalid_credentials')
		expect(result.userMessage).toBe(copy.errors.invalidCredentials)
	})

	it('maps auth rate limiting', () => {
		const result = toAppError(new AuthApiError('Too many', 429, 'over_email_send_rate_limit'))
		expect(result.kind).toBe('rate_limit')
	})

	it('treats retryable auth fetch errors as network errors', () => {
		const result = toAppError(new AuthRetryableFetchError('Failed to fetch', 0))
		expect(result.kind).toBe('network')
		expect(result.userMessage).toBe(copy.errors.network)
	})

	it('never exposes unknown backend messages', () => {
		const result = toAppError(
			new AuthApiError('relation "x" does not exist', 500, 'unexpected_failure'),
		)
		expect(result.userMessage).toBe(copy.errors.generic)
		expect(result.userMessage).not.toContain('relation')
	})

	it('maps Postgrest permission errors to authorization', () => {
		const result = toAppError({
			code: '42501',
			message: 'new row violates row-level security policy',
			details: null,
			hint: null,
		})
		expect(result.kind).toBe('authorization')
		expect(result.userMessage).not.toContain('row-level')
	})

	it('maps other Postgrest errors to database', () => {
		const result = toAppError({ code: '23505', message: 'duplicate key', details: 'x', hint: null })
		expect(result.kind).toBe('database')
		expect(result.userMessage).toBe(copy.errors.generic)
	})

	it('maps fetch TypeErrors to network', () => {
		expect(toAppError(new TypeError('Network request failed')).kind).toBe('network')
	})

	it('wraps unknown values as unexpected', () => {
		const result = toAppError('boom')
		expect(result.kind).toBe('unexpected')
		expect(result.userMessage).toBe(copy.errors.generic)
	})

	it('returns null for no error and the safe message otherwise', () => {
		expect(getErrorMessage(null)).toBeNull()
		expect(getErrorMessage(new Error('internal'))).toBe(copy.errors.generic)
	})
})
