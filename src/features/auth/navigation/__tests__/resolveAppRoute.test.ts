import type { Profile } from '@/features/auth/types'

import { resolveAppRoute, type AppRouteInput } from '../resolveAppRoute'

const profile = (account_type: Profile['account_type']): Profile => ({
	id: 'user-1',
	full_name: 'Test User',
	account_type,
	avatar_url: null,
	created_at: '2026-01-01T00:00:00Z',
	updated_at: '2026-01-01T00:00:00Z',
})

const base: AppRouteInput = {
	authStatus: 'signed_in',
	isRecoveringPassword: false,
	profile: { status: 'success', data: profile('customer') },
}

describe('resolveAppRoute', () => {
	it('waits while the session is initialising', () => {
		expect(resolveAppRoute({ ...base, authStatus: 'initializing' })).toBe('loading')
	})

	it('sends signed-out users to auth regardless of stale profile data', () => {
		expect(resolveAppRoute({ ...base, authStatus: 'signed_out' })).toBe('auth')
	})

	it('keeps a user in the auth flow during password recovery', () => {
		expect(resolveAppRoute({ ...base, isRecoveringPassword: true })).toBe('auth')
	})

	it('waits for the profile after sign-in', () => {
		expect(resolveAppRoute({ ...base, profile: { status: 'pending', data: undefined } })).toBe(
			'loading',
		)
	})

	it('routes customers and vendors to their own areas', () => {
		expect(resolveAppRoute(base)).toBe('customer')
		expect(
			resolveAppRoute({ ...base, profile: { status: 'success', data: profile('vendor') } }),
		).toBe('vendor')
	})

	it('handles a failed profile load', () => {
		expect(resolveAppRoute({ ...base, profile: { status: 'error', data: undefined } })).toBe(
			'account_issue',
		)
	})

	it('handles an authenticated user whose profile does not exist yet', () => {
		expect(resolveAppRoute({ ...base, profile: { status: 'success', data: null } })).toBe(
			'account_issue',
		)
	})
})
