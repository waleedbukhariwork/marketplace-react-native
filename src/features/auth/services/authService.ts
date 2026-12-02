import type { AuthChangeEvent, Session } from '@supabase/supabase-js'

import { logger } from '@/lib/logger'
import { supabase } from '@/lib/supabase/client'
import { throwIfError } from '@/lib/supabase/result'
import { secureSessionStorage } from '@/lib/supabase/secureSessionStorage'

import type { ForgotPasswordValues, SignInValues, SignUpValues } from '../schemas/authSchemas'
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
	// A verified email fails with `user_already_exists`; an unverified one gets a new code instead.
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

// Marks a recovery in progress so a cold start can tell an unfinished reset from a normal session
// (a recovery session's JWT `amr` is just `otp`, like any code sign-in). Holds no personal data.
const RECOVERY_PENDING_KEY = 'electra.auth.recovery-pending'

export async function hasPendingRecovery(): Promise<boolean> {
	return (await secureSessionStorage.getItem(RECOVERY_PENDING_KEY)) !== null
}

export async function clearPendingRecovery(): Promise<void> {
	await secureSessionStorage.removeItem(RECOVERY_PENDING_KEY)
}

/** On success Supabase emits PASSWORD_RECOVERY with a recovery session. */
export async function verifyRecoveryCode(email: string, code: string): Promise<void> {
	// Written first, so a crash after the session is stored still leaves the marker behind.
	await secureSessionStorage.setItem(RECOVERY_PENDING_KEY, 'true')
	const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'recovery' })
	if (error) {
		await clearPendingRecovery()
		throwIfError(error)
	}
}

/** Sets the password on the current recovery session, then signs out every other session. */
export async function updatePassword(password: string): Promise<void> {
	const { error } = await supabase.auth.updateUser({ password })
	throwIfError(error)
	await clearPendingRecovery()

	// Best effort: the password has already changed, so a failure here must not fail the reset.
	const others = await supabase.auth.signOut({ scope: 'others' })
	if (others.error) logger.warn('Could not sign out other sessions', { code: others.error.code })
}

/**
 * Discards the recovery session. Never fails: supabase-js removes the local session before the
 * revoke request, so an error only means the server copy expires on its own.
 */
export async function cancelRecovery(): Promise<void> {
	const { error } = await supabase.auth.signOut({ scope: 'local' })
	await clearPendingRecovery()
	if (error) logger.warn('Recovery session was not revoked on the server', { code: error.code })
}

export async function signOut(): Promise<void> {
	const { error } = await supabase.auth.signOut({ scope: 'local' })
	throwIfError(error)
}
