import type { AuthChangeEvent, Session } from '@supabase/supabase-js'

import type { AuthStatus } from '../types'
import { recoveryReducer, type RecoveryEvent, type RecoveryPhase } from './recoveryMachine'

/**
 * Session, recovery marker and recovery phase in one pure reducer, so a recovery session and its
 * phase always change in the same update (docs/ARCHITECTURE.md → Password reset state machine).
 */
export interface AuthState {
	session: Session | null
	sessionKnown: boolean
	/** Whether an earlier run left a recovery unfinished; null until read from storage. */
	pendingRecovery: boolean | null
	recovery: RecoveryPhase
}

export type AuthAction =
	| { type: 'auth_event'; event: AuthChangeEvent; session: Session | null }
	| { type: 'pending_recovery_read'; pending: boolean }
	| { type: 'recovery'; event: RecoveryEvent }

export const initialAuthState: AuthState = {
	session: null,
	sessionKnown: false,
	pendingRecovery: null,
	recovery: 'idle',
}

export const isRestored = (state: AuthState) => state.sessionKnown && state.pendingRecovery !== null

export function authReducer(state: AuthState, action: AuthAction): AuthState {
	const next = applyAction(state, action)
	// The restored session and the stored marker arrive independently; decide once both are known.
	if (!isRestored(state) && isRestored(next)) {
		return {
			...next,
			recovery: recoveryReducer(next.recovery, {
				type: 'RESTORED',
				pendingRecovery: next.pendingRecovery === true,
				hasSession: next.session !== null,
			}),
		}
	}
	return next
}

function applyAction(state: AuthState, action: AuthAction): AuthState {
	switch (action.type) {
		case 'auth_event': {
			const base = { ...state, session: action.session, sessionKnown: true }
			if (action.event === 'PASSWORD_RECOVERY') {
				return { ...base, recovery: recoveryReducer(state.recovery, { type: 'RECOVERY_SESSION' }) }
			}
			if (action.event === 'SIGNED_OUT') {
				return { ...base, recovery: recoveryReducer(state.recovery, { type: 'SIGNED_OUT' }) }
			}
			return base
		}
		case 'pending_recovery_read':
			return { ...state, pendingRecovery: action.pending }
		case 'recovery':
			return { ...state, recovery: recoveryReducer(state.recovery, action.event) }
	}
}

export function deriveStatus(state: AuthState): AuthStatus {
	if (!isRestored(state)) return 'initializing'
	return state.session ? 'signed_in' : 'signed_out'
}
