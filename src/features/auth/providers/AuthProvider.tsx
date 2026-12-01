import type { Session, User } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import {
	createContext,
	use,
	useCallback,
	useEffect,
	useMemo,
	useState,
	type ReactNode,
} from 'react'

import type { ResetPasswordValues } from '../schemas/authSchemas'
import * as authService from '../services/authService'
import type { AuthStatus } from '../types'

export interface AuthContextValue {
	status: AuthStatus
	session: Session | null
	user: User | null
	/** Verifying a recovery code signs the user in; this keeps them on the reset screen until the password changes. */
	isRecoveringPassword: boolean
	resetPassword: (email: string, values: ResetPasswordValues) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

interface SessionState {
	status: AuthStatus
	session: Session | null
}

/**
 * Single source of truth for the session. INITIAL_SESSION (emitted after the stored
 * session is restored) ends initialisation; SIGNED_OUT also covers expired refresh tokens.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
	const queryClient = useQueryClient()
	const [state, setState] = useState<SessionState>({ status: 'initializing', session: null })
	const [isRecoveringPassword, setIsRecoveringPassword] = useState(false)

	useEffect(() => {
		return authService.subscribeToAuthChanges((event, session) => {
			setState({ status: session ? 'signed_in' : 'signed_out', session })
			if (event === 'SIGNED_OUT') queryClient.clear()
		})
	}, [queryClient])

	const resetPassword = useCallback(async (email: string, values: ResetPasswordValues) => {
		setIsRecoveringPassword(true)
		try {
			await authService.resetPassword(email, values)
		} finally {
			setIsRecoveringPassword(false)
		}
	}, [])

	const value = useMemo<AuthContextValue>(
		() => ({
			status: state.status,
			session: state.session,
			user: state.session?.user ?? null,
			isRecoveringPassword,
			resetPassword,
		}),
		[state, isRecoveringPassword, resetPassword],
	)

	return <AuthContext value={value}>{children}</AuthContext>
}

export function useAuth(): AuthContextValue {
	const context = use(AuthContext)
	if (!context) throw new Error('useAuth must be used within <AuthProvider>')
	return context
}
