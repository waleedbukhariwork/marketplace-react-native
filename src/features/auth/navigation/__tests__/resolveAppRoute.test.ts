import type { Profile } from '@/features/auth/types'

import {
	canBrowseShop,
	isRoutePending,
	resolveAppRoute,
	type AppRouteInput,
} from '../resolveAppRoute'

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
	recovery: 'idle',
	profile: { status: 'success', data: profile('customer') },
}

describe('resolveAppRoute', () => {
	it('waits while the session is initialising', () => {
		expect(resolveAppRoute({ ...base, authStatus: 'initializing' })).toBe('loading')
	})

	it('treats signed-out users as guests regardless of stale profile data', () => {
		expect(resolveAppRoute({ ...base, authStatus: 'signed_out' })).toBe('guest')
	})

	it('keeps a user a guest while a recovery code is being verified', () => {
		expect(resolveAppRoute({ ...base, recovery: 'verifying' })).toBe('guest')
	})

	it('confines a recovery session to the recovery area, whatever the profile', () => {
		expect(resolveAppRoute({ ...base, recovery: 'awaiting_password' })).toBe('recovery')
		expect(
			resolveAppRoute({
				...base,
				recovery: 'awaiting_password',
				profile: { status: 'success', data: profile('vendor') },
			}),
		).toBe('recovery')
		expect(
			resolveAppRoute({
				...base,
				recovery: 'awaiting_password',
				profile: { status: 'pending', data: undefined },
			}),
		).toBe('recovery')
	})

	it('waits while an unfinished recovery from an earlier run is discarded', () => {
		expect(resolveAppRoute({ ...base, recovery: 'stale' })).toBe('loading')
	})

	it('treats a signed-out user as a guest even if a recovery phase lingers', () => {
		expect(resolveAppRoute({ ...base, authStatus: 'signed_out', recovery: 'verifying' })).toBe(
			'guest',
		)
	})

	it('resolves the role after sign-in without leaving the shop', () => {
		expect(resolveAppRoute({ ...base, profile: { status: 'pending', data: undefined } })).toBe(
			'resolving',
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

	describe('canBrowseShop', () => {
		it.each([
			['guest', true],
			['resolving', true],
			['customer', true],
			['loading', false],
			['recovery', false],
			['vendor', false],
			['account_issue', false],
		] as const)('%s → %s', (route, expected) => {
			expect(canBrowseShop(route)).toBe(expected)
		})
	})

	describe('isRoutePending', () => {
		it.each([
			['loading', true],
			['resolving', true],
			['guest', false],
			['customer', false],
		] as const)('%s → %s', (route, expected) => {
			expect(isRoutePending(route)).toBe(expected)
		})
	})
})
