import { fakeSession } from '@/test-utils/supabaseMock'

import { authReducer, deriveStatus, initialAuthState, type AuthState } from '../authState'

const session = fakeSession()

function reduce(...actions: Parameters<typeof authReducer>[1][]): AuthState {
	return actions.reduce(authReducer, initialAuthState)
}

describe('authReducer', () => {
	it('stays initialising until both the session and the marker are known', () => {
		const sessionOnly = reduce({ type: 'auth_event', event: 'INITIAL_SESSION', session })
		expect(deriveStatus(sessionOnly)).toBe('initializing')

		const markerOnly = reduce({ type: 'pending_recovery_read', pending: false })
		expect(deriveStatus(markerOnly)).toBe('initializing')
	})

	it.each([
		['session first', 'auth_event' as const],
		['marker first', 'pending_recovery_read' as const],
	])('marks an unfinished recovery as stale, %s', (_label, first) => {
		const sessionEvent = { type: 'auth_event' as const, event: 'INITIAL_SESSION' as const, session }
		const marker = { type: 'pending_recovery_read' as const, pending: true }
		const state =
			first === 'auth_event' ? reduce(sessionEvent, marker) : reduce(marker, sessionEvent)
		expect(state.recovery).toBe('stale')
		expect(deriveStatus(state)).toBe('signed_in')
	})

	it('restores an ordinary session as idle', () => {
		const state = reduce(
			{ type: 'pending_recovery_read', pending: false },
			{ type: 'auth_event', event: 'INITIAL_SESSION', session },
		)
		expect(state.recovery).toBe('idle')
		expect(deriveStatus(state)).toBe('signed_in')
	})

	it('applies the recovery session and its phase in one update', () => {
		const state = reduce(
			{ type: 'pending_recovery_read', pending: false },
			{ type: 'auth_event', event: 'INITIAL_SESSION', session: null },
			{ type: 'recovery', event: { type: 'VERIFY_STARTED' } },
			{ type: 'auth_event', event: 'PASSWORD_RECOVERY', session },
		)
		expect(state.session).toBe(session)
		expect(state.recovery).toBe('awaiting_password')
	})

	it('ends recovery on sign-out', () => {
		const state = reduce(
			{ type: 'pending_recovery_read', pending: false },
			{ type: 'auth_event', event: 'PASSWORD_RECOVERY', session },
			{ type: 'auth_event', event: 'SIGNED_OUT', session: null },
		)
		expect(state.recovery).toBe('idle')
		expect(deriveStatus(state)).toBe('signed_out')
	})

	it('decides the restored state only once', () => {
		const state = reduce(
			{ type: 'pending_recovery_read', pending: true },
			{ type: 'auth_event', event: 'INITIAL_SESSION', session: null },
			{ type: 'auth_event', event: 'SIGNED_IN', session },
		)
		expect(state.recovery).toBe('idle')
	})
})
