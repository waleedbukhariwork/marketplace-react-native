import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js'

import { toAppError } from '@/lib/errors'
import { logger } from '@/lib/logger'

import { createQueryClient, shouldRetry } from '../queryClient'
import { queryKeys } from '../queryKeys'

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

describe('createQueryClient error reporting', () => {
	const databaseError = {
		code: '55000',
		message: 'record is not assigned yet',
		details: null,
		hint: null,
	}

	afterEach(() => jest.restoreAllMocks())

	it('names the failing query without its values', async () => {
		const report = jest.spyOn(logger, 'error').mockImplementation(() => undefined)
		const client = createQueryClient()
		await client
			.fetchQuery({
				queryKey: queryKeys.orders.latestActive('user-1'),
				queryFn: () => Promise.reject(toAppError(databaseError, 500)),
				retry: false,
			})
			.catch(() => undefined)
		expect(report).toHaveBeenCalledWith(
			'Request failed',
			expect.objectContaining({ kind: 'database', code: '55000', status: 500 }),
			{ request: 'orders.latest-active' },
		)
		expect(JSON.stringify(report.mock.calls[0]?.[2])).not.toContain('user-1')
	})

	it('reports a mutation without a key as a mutation', async () => {
		const report = jest.spyOn(logger, 'error').mockImplementation(() => undefined)
		const client = createQueryClient()
		await client
			.getMutationCache()
			.build(client, { mutationFn: () => Promise.reject(databaseError) })
			.execute(undefined)
			.catch(() => undefined)
		expect(report).toHaveBeenCalledWith('Request failed', expect.anything(), {
			request: 'mutation',
		})
	})

	it('does not report expected failures', async () => {
		const report = jest.spyOn(logger, 'error').mockImplementation(() => undefined)
		const client = createQueryClient()
		await client
			.fetchQuery({
				queryKey: queryKeys.catalog.home,
				queryFn: () => Promise.reject({ code: '42501', message: 'rls', details: null, hint: null }),
				retry: false,
			})
			.catch(() => undefined)
		expect(report).not.toHaveBeenCalled()
	})
})
