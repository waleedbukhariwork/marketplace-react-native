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

	it.each([
		['current_password_invalid', 400, 'validation', copy.errors.currentPasswordIncorrect],
		['current_password_required', 400, 'validation', copy.errors.currentPasswordRequired],
		['reauthentication_needed', 400, 'authentication', copy.errors.reauthenticationNeeded],
		['same_password', 422, 'validation', copy.errors.samePassword],
		['weak_password', 422, 'validation', copy.errors.weakPassword],
		['over_request_rate_limit', 429, 'rate_limit', copy.errors.rateLimited],
	])('maps the password-change refusal %s', (code, status, kind, userMessage) => {
		const result = toAppError(new AuthApiError('server text', status, code))
		expect(result).toMatchObject({ kind, code, userMessage })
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
		expect(result.status).toBeUndefined()
	})

	it('keeps the HTTP status of the PostgREST response it is given', () => {
		const error = { code: '55000', message: 'not assigned', details: null, hint: null }
		expect(toAppError(error, 500).status).toBe(500)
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

	it.each([
		['EL007', 'Your wishlist is full (200 items). Remove something to save this.'],
		['EL009', 'Your cart is full (50 items). Remove something to add this.'],
		['EL010', 'You can save up to 10 addresses. Delete one to add another.'],
	])('fills the configured limit into the %s message', (code, message) => {
		const error = { code, message: 'limit reached', details: null, hint: null }
		expect(getErrorMessage(error)).toBe(message)
	})

	it.each([
		['cod_open_limit', copy.errors.codOpenLimit],
		['cod_total_limit', copy.errors.codTotalLimit],
		[null, copy.errors.codLimit],
		['something new', copy.errors.codLimit],
	])('tells the cash-on-delivery limits apart by DETAIL (%s)', (details, message) => {
		const result = toAppError({ code: 'EL004', message: 'cod limit', details, hint: null })
		expect(result).toMatchObject({ kind: 'validation', code: 'EL004', userMessage: message })
	})

	it('maps a reused order key (EL012) to a safe validation error', () => {
		const result = toAppError({ code: 'EL012', message: 'key reused', details: null, hint: null })
		expect(result).toMatchObject({
			kind: 'validation',
			code: 'EL012',
			userMessage: copy.errors.orderAlreadyPlaced,
		})
	})

	it('maps an account deletion refused for open orders (EL013) to a safe validation error', () => {
		const result = toAppError({ code: 'EL013', message: 'open orders', details: null, hint: null })
		expect(result).toMatchObject({
			kind: 'validation',
			code: 'EL013',
			userMessage: copy.errors.accountHasOpenOrders,
		})
	})
})
