import type { Session, User } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import {
	createContext,
	use,
	useCallback,
	useEffect,
	useMemo,
	useReducer,
	type ReactNode,
} from 'react'

import { toAppError } from '@/lib/errors'
import { logger } from '@/lib/logger'

import { authReducer, deriveStatus, initialAuthState, isRestored } from '../navigation/authState'
import type { RecoveryPhase } from '../navigation/recoveryMachine'
import * as authService from '../services/authService'
import type { AuthStatus } from '../types'

export interface AuthContextValue {
	status: AuthStatus
	session: Session | null
	user: User | null
	/** Password-reset progress. Drives route confinement in `resolveAppRoute`. */
	recovery: RecoveryPhase
	verifyRecoveryCode: (email: string, code: string) => Promise<void>
	updatePassword: (password: string) => Promise<void>
	cancelRecovery: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

/**
 * Single source of truth for the session. INITIAL_SESSION (emitted after the stored
 * session is restored) ends initialisation together with the recovery marker; SIGNED_OUT
 * also covers expired refresh tokens.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
	const queryClient = useQueryClient()
	const [state, dispatch] = useReducer(authReducer, initialAuthState)

	useEffect(() => {
		return authService.subscribeToAuthChanges((event, session) => {
			dispatch({ type: 'auth_event', event, session })
			if (event === 'SIGNED_OUT') queryClient.clear()
		})
	}, [queryClient])

	useEffect(() => {
		let active = true
		authService
			.hasPendingRecovery()
			// Fail closed: if the marker can't be read, treat any restored session as unfinished recovery.
			.catch(() => true)
			.then((pending) => {
				if (active) dispatch({ type: 'pending_recovery_read', pending })
			})
		return () => {
			active = false
		}
	}, [])

	useEffect(() => {
		if (state.recovery !== 'stale') return
		authService
			.cancelRecovery()
			.catch((error: unknown) => logger.error('Could not discard a stale recovery session', error))
	}, [state.recovery])

	// Signed out with no reset in progress, no marker may remain: a leftover one would sign the
	// next ordinary session out on its following launch. Idempotent.
	const signedOutAndIdle = isRestored(state) && state.session === null && state.recovery === 'idle'
	useEffect(() => {
		if (!signedOutAndIdle) return
		authService
			.clearPendingRecovery()
			.catch((error: unknown) => logger.error('Could not clear the recovery marker', error))
	}, [signedOutAndIdle])

	const verifyRecoveryCode = useCallback(async (email: string, code: string) => {
		dispatch({ type: 'recovery', event: { type: 'VERIFY_STARTED' } })
		try {
			await authService.verifyRecoveryCode(email, code)
		} catch (error) {
			dispatch({ type: 'recovery', event: { type: 'VERIFY_FAILED' } })
			throw error
		}
		// Normally PASSWORD_RECOVERY already did this; repeated so a missed event can't strand the user.
		dispatch({ type: 'recovery', event: { type: 'RECOVERY_SESSION' } })
	}, [])

	const updatePassword = useCallback(async (password: string) => {
		try {
			await authService.updatePassword(password)
		} catch (error) {
			const { kind } = toAppError(error)
			// A recovery session the server no longer accepts can't be retried: discard it.
			if (kind === 'authentication' || kind === 'authorization') {
				await authService.cancelRecovery()
				dispatch({ type: 'recovery', event: { type: 'SESSION_FAILED' } })
			}
			throw error
		}
		dispatch({ type: 'recovery', event: { type: 'PASSWORD_UPDATED' } })
	}, [])

	const cancelRecovery = useCallback(async () => {
		await authService.cancelRecovery()
		dispatch({ type: 'recovery', event: { type: 'CANCELLED' } })
	}, [])

	const value = useMemo<AuthContextValue>(
		() => ({
			status: deriveStatus(state),
			session: state.session,
			user: state.session?.user ?? null,
			recovery: state.recovery,
			verifyRecoveryCode,
			updatePassword,
			cancelRecovery,
		}),
		[state, verifyRecoveryCode, updatePassword, cancelRecovery],
	)

	return <AuthContext value={value}>{children}</AuthContext>
}

export function useAuth(): AuthContextValue {
	const context = use(AuthContext)
	if (!context) throw new Error('useAuth must be used within <AuthProvider>')
	return context
}
