import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js'

import { shouldRetry } from '../queryClient'

describe('shouldRetry', () => {
	it('retries transient failures a limited number of times', () => {
		const offline = new AuthRetryableFetchError('Failed to fetch', 0)
		expect(shouldRetry(0, offline)).toBe(true)
		expect(shouldRetry(2, offline)).toBe(false)
	})

	it('never retries auth, permission or validation failures', () => {
		expect(shouldRetry(0, new AuthApiError('bad', 400, 'invalid_credentials'))).toBe(false)
		expect(shouldRetry(0, { code: '42501', message: 'rls', details: null, hint: null })).toBe(false)
	})
})
