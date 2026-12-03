import { useMutation } from '@tanstack/react-query'

import { appConfig } from '@/config/app'

import { startCodeCooldown } from './codeCooldowns'
import { useAuth } from '../providers/AuthProvider'
import * as authService from '../services/authService'

export function useSignIn() {
	return useMutation({ mutationFn: authService.signIn })
}

export function useSignUp() {
	return useMutation({
		mutationFn: authService.signUp,
		onSuccess: (result) => {
			// Supabase has just emailed a code (new or still-unverified account).
			if (result.status === 'verification_required') {
				startCodeCooldown('signup', result.email, appConfig.auth.resendCooldownMs)
			}
		},
	})
}

export function useRequestPasswordReset() {
	return useMutation({
		mutationFn: authService.requestPasswordReset,
		onSuccess: (_data, { email }) =>
			startCodeCooldown('recovery', email, appConfig.auth.resendCooldownMs),
	})
}

export function useVerifyEmail() {
	return useMutation({
		mutationFn: ({ email, code }: { email: string; code: string }) =>
			authService.verifyEmail(email, code),
	})
}

/** On success the user is confined to choosing a new password (route `recovery`). */
export function useVerifyRecoveryCode() {
	const { verifyRecoveryCode } = useAuth()
	return useMutation({
		mutationFn: ({ email, code }: { email: string; code: string }) =>
			verifyRecoveryCode(email, code),
	})
}

export function useUpdatePassword() {
	const { updatePassword } = useAuth()
	return useMutation({ mutationFn: updatePassword })
}

export function useCancelRecovery() {
	const { cancelRecovery } = useAuth()
	return useMutation({ mutationFn: cancelRecovery })
}

export function useSignOut() {
	return useMutation({ mutationFn: authService.signOut })
}

/** Keeps this device signed in; the server checks the current password. */
export function useChangePassword() {
	return useMutation({ mutationFn: authService.changePassword })
}

export function useSignOutOtherSessions() {
	return useMutation({ mutationFn: authService.signOutOtherSessions })
}

/** On success this device is signed out, so the route guards leave the account screens. */
export function useDeleteAccount() {
	return useMutation({ mutationFn: authService.deleteAccount })
}
