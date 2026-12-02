/**
 * Password-recovery phases (docs/ARCHITECTURE.md → Password reset state machine).
 * - idle: no recovery in progress.
 * - verifying: a recovery code is being checked; a session may appear before the call returns.
 * - awaiting_password: a recovery session exists; the user is confined to choosing a password.
 * - stale: a recovery left unfinished by an earlier app run; the session is being discarded.
 */
export type RecoveryPhase = 'idle' | 'verifying' | 'awaiting_password' | 'stale'

export type RecoveryEvent =
	| { type: 'VERIFY_STARTED' }
	| { type: 'VERIFY_FAILED' }
	| { type: 'RECOVERY_SESSION' }
	| { type: 'PASSWORD_UPDATED' }
	| { type: 'CANCELLED' }
	| { type: 'SESSION_FAILED' }
	| { type: 'SIGNED_OUT' }
	| { type: 'RESTORED'; pendingRecovery: boolean; hasSession: boolean }

export function recoveryReducer(phase: RecoveryPhase, event: RecoveryEvent): RecoveryPhase {
	switch (event.type) {
		case 'VERIFY_STARTED':
			return phase === 'idle' ? 'verifying' : phase
		case 'VERIFY_FAILED':
			return phase === 'verifying' ? 'idle' : phase
		// Any recovery session is confined, whatever started it.
		case 'RECOVERY_SESSION':
			return 'awaiting_password'
		case 'PASSWORD_UPDATED':
		case 'CANCELLED':
		case 'SESSION_FAILED':
			return phase === 'awaiting_password' ? 'idle' : phase
		case 'SIGNED_OUT':
			return 'idle'
		case 'RESTORED':
			return event.pendingRecovery && event.hasSession ? 'stale' : phase
	}
}
