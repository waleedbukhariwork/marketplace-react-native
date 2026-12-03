import { AuthApiError } from '@supabase/supabase-js'

import { AppError } from '@/lib/errors'

import { throwIfError, unwrap } from '../result'

describe('Supabase result helpers', () => {
	it('returns data when there is no error', () => {
		expect(unwrap({ data: { id: 1 }, error: null })).toEqual({ id: 1 })
		expect(() => throwIfError(null)).not.toThrow()
	})

	it('converts Supabase errors into AppErrors', () => {
		const error = new AuthApiError('bad', 400, 'invalid_credentials')
		expect(() => unwrap({ data: null, error })).toThrow(AppError)
		expect(() =>
			throwIfError({ code: '42501', message: 'rls', details: null, hint: null }),
		).toThrow(expect.objectContaining({ kind: 'authorization' }))
	})

	it('keeps the response status on database errors', () => {
		const error = { code: '55000', message: 'not assigned', details: null, hint: null }
		expect(() => unwrap({ data: null, error, status: 500 })).toThrow(
			expect.objectContaining({ kind: 'database', code: '55000', status: 500 }),
		)
	})
})
