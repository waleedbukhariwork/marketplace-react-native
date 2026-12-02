import { recoveryReducer, type RecoveryEvent, type RecoveryPhase } from '../recoveryMachine'

const PHASES: RecoveryPhase[] = ['idle', 'verifying', 'awaiting_password', 'stale']

describe('recoveryReducer', () => {
	it.each<[RecoveryPhase, RecoveryEvent, RecoveryPhase]>([
		['idle', { type: 'VERIFY_STARTED' }, 'verifying'],
		['verifying', { type: 'VERIFY_FAILED' }, 'idle'],
		['verifying', { type: 'RECOVERY_SESSION' }, 'awaiting_password'],
		['awaiting_password', { type: 'PASSWORD_UPDATED' }, 'idle'],
		['awaiting_password', { type: 'CANCELLED' }, 'idle'],
		['awaiting_password', { type: 'SESSION_FAILED' }, 'idle'],
		['idle', { type: 'RESTORED', pendingRecovery: true, hasSession: true }, 'stale'],
		['idle', { type: 'RESTORED', pendingRecovery: true, hasSession: false }, 'idle'],
		['idle', { type: 'RESTORED', pendingRecovery: false, hasSession: true }, 'idle'],
		['stale', { type: 'SIGNED_OUT' }, 'idle'],
	])('%s + %j → %s', (from, event, to) => {
		expect(recoveryReducer(from, event)).toBe(to)
	})

	it.each(PHASES)('confines any recovery session, even from %s', (phase) => {
		expect(recoveryReducer(phase, { type: 'RECOVERY_SESSION' })).toBe('awaiting_password')
	})

	it.each(PHASES)('returns to idle on sign-out from %s', (phase) => {
		expect(recoveryReducer(phase, { type: 'SIGNED_OUT' })).toBe('idle')
	})

	it('ignores events that do not apply to the current phase', () => {
		expect(recoveryReducer('idle', { type: 'PASSWORD_UPDATED' })).toBe('idle')
		expect(recoveryReducer('stale', { type: 'CANCELLED' })).toBe('stale')
		expect(recoveryReducer('awaiting_password', { type: 'VERIFY_STARTED' })).toBe(
			'awaiting_password',
		)
		expect(recoveryReducer('awaiting_password', { type: 'VERIFY_FAILED' })).toBe(
			'awaiting_password',
		)
	})
})
