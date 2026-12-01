import type { AuthChangeEvent, Session } from '@supabase/supabase-js'

import { supabase } from '@/lib/supabase/client'
import { throwIfError } from '@/lib/supabase/result'

import type {
	ForgotPasswordValues,
	ResetPasswordValues,
	SignInValues,
	SignUpValues,
} from '../schemas/authSchemas'
import type { SignUpResult } from '../types'

// Navigation is never done here: auth events update AuthProvider and the route guards react.

/** Returns an unsubscribe function. The listener must stay synchronous (async work here can deadlock auth). */
export function subscribeToAuthChanges(
	listener: (event: AuthChangeEvent, session: Session | null) => void,
): () => void {
	const { data } = supabase.auth.onAuthStateChange(listener)
	return () => data.subscription.unsubscribe()
}

export async function signIn({ email, password }: SignInValues): Promise<void> {
	const { error } = await supabase.auth.signInWithPassword({ email, password })
	throwIfError(error)
}

export async function signUp(values: SignUpValues): Promise<SignUpResult> {
	const { data, error } = await supabase.auth.signUp({
		email: values.email,
		password: values.password,
		// Untrusted hints; the database trigger sanitises them.
		options: { data: { full_name: values.fullName, account_type: values.accountType } },
	})
	throwIfError(error)
	return data.session
		? { status: 'signed_in' }
		: { status: 'verification_required', email: values.email }
}

export async function verifyEmail(email: string, code: string): Promise<void> {
	const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' })
	throwIfError(error)
}

export async function resendVerificationCode(email: string): Promise<void> {
	const { error } = await supabase.auth.resend({ type: 'signup', email })
	throwIfError(error)
}

export async function requestPasswordReset({ email }: ForgotPasswordValues): Promise<void> {
	const { error } = await supabase.auth.resetPasswordForEmail(email)
	throwIfError(error)
}

/** If the password update fails after the code is accepted, the recovery session is discarded. */
export async function resetPassword(
	email: string,
	{ code, password }: ResetPasswordValues,
): Promise<void> {
	const verified = await supabase.auth.verifyOtp({ email, token: code, type: 'recovery' })
	throwIfError(verified.error)

	const updated = await supabase.auth.updateUser({ password })
	if (updated.error) {
		await supabase.auth.signOut({ scope: 'local' })
		throwIfError(updated.error)
	}
}

export async function signOut(): Promise<void> {
	const { error } = await supabase.auth.signOut({ scope: 'local' })
	throwIfError(error)
}
