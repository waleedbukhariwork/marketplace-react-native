import { useMutation } from '@tanstack/react-query'

import { useAuth } from '../providers/AuthProvider'
import type { ResetPasswordValues } from '../schemas/authSchemas'
import * as authService from '../services/authService'

export function useSignIn() {
	return useMutation({ mutationFn: authService.signIn })
}

export function useSignUp() {
	return useMutation({ mutationFn: authService.signUp })
}

export function useVerifyEmail() {
	return useMutation({
		mutationFn: ({ email, code }: { email: string; code: string }) =>
			authService.verifyEmail(email, code),
	})
}

export function useResendVerificationCode() {
	return useMutation({ mutationFn: authService.resendVerificationCode })
}

export function useRequestPasswordReset() {
	return useMutation({ mutationFn: authService.requestPasswordReset })
}

export function useResetPassword() {
	const { resetPassword } = useAuth()
	return useMutation({
		mutationFn: ({ email, values }: { email: string; values: ResetPasswordValues }) =>
			resetPassword(email, values),
	})
}

export function useSignOut() {
	return useMutation({ mutationFn: authService.signOut })
}
