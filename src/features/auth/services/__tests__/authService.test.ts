import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js'

import { copy } from '@/i18n'
import { AppError } from '@/lib/errors'
import {
	readSecureStorage,
	resetSecureStorage,
	secureSessionStorage,
} from '@/test-utils/secureStorageMock'
import { fakeSession, supabase } from '@/test-utils/supabaseMock'

import * as authService from '../authService'

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))
jest.mock('@/lib/supabase/secureSessionStorage', () =>
	jest.requireActual('@/test-utils/secureStorageMock'),
)

const auth = supabase.auth

describe('authService', () => {
	describe('signIn', () => {
		it('signs in with email and password', async () => {
			auth.signInWithPassword.mockResolvedValue({ data: { session: fakeSession() }, error: null })
			await authService.signIn({ email: 'a@b.co', password: 'pw' })
			expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'a@b.co', password: 'pw' })
		})

		it('throws a user-safe AppError on bad credentials', async () => {
			auth.signInWithPassword.mockResolvedValue({
				data: { session: null },
				error: new AuthApiError('Invalid login credentials', 400, 'invalid_credentials'),
			})
			const promise = authService.signIn({ email: 'a@b.co', password: 'wrong' })
			await expect(promise).rejects.toBeInstanceOf(AppError)
			await expect(promise).rejects.toMatchObject({
				kind: 'authentication',
				userMessage: copy.errors.invalidCredentials,
			})
		})
	})

	describe('signUp', () => {
		const values = {
			fullName: 'Bilal',
			email: 'bilal@example.com',
			password: 'secret123',
			confirmPassword: 'secret123',
			accountType: 'vendor' as const,
		}

		it('sends name and account type as metadata, never the confirmation', async () => {
			auth.signUp.mockResolvedValue({ data: { user: {}, session: null }, error: null })
			await authService.signUp(values)
			expect(auth.signUp).toHaveBeenCalledWith({
				email: 'bilal@example.com',
				password: 'secret123',
				options: { data: { full_name: 'Bilal', account_type: 'vendor' } },
			})
		})

		it('requires verification when no session is returned (incl. unverified duplicates)', async () => {
			auth.signUp.mockResolvedValue({
				data: { user: { identities: [] }, session: null },
				error: null,
			})
			await expect(authService.signUp(values)).resolves.toEqual({
				status: 'verification_required',
				email: 'bilal@example.com',
			})
		})

		it.each(['user_already_exists', 'email_exists'])(
			'reports a verified duplicate (%s) as an existing account',
			async (code) => {
				auth.signUp.mockResolvedValue({
					data: { user: null, session: null },
					error: new AuthApiError('User already registered', 422, code),
				})
				await expect(authService.signUp(values)).rejects.toMatchObject({
					code,
					userMessage: copy.errors.accountExists,
				})
			},
		)

		it('still reports other sign-up failures', async () => {
			auth.signUp.mockResolvedValue({
				data: { user: null, session: null },
				error: new AuthApiError('Password is too weak', 422, 'weak_password'),
			})
			await expect(authService.signUp(values)).rejects.toMatchObject({
				userMessage: copy.errors.weakPassword,
			})
		})

		it('reports signed_in when confirmation is disabled', async () => {
			auth.signUp.mockResolvedValue({ data: { user: {}, session: fakeSession() }, error: null })
			await expect(authService.signUp(values)).resolves.toEqual({ status: 'signed_in' })
		})
	})

	describe('password recovery', () => {
		const MARKER = 'electra.auth.recovery-pending'

		beforeEach(() => resetSecureStorage())

		it('records the pending recovery before verifying the code', async () => {
			const order: string[] = []
			secureSessionStorage.setItem.mockImplementationOnce(async () => {
				order.push('marker')
			})
			auth.verifyOtp.mockImplementation(async () => {
				order.push('verify')
				return { data: {}, error: null }
			})
			await authService.verifyRecoveryCode('a@b.co', '123456')
			expect(order).toEqual(['marker', 'verify'])
			expect(auth.verifyOtp).toHaveBeenCalledWith({
				email: 'a@b.co',
				token: '123456',
				type: 'recovery',
			})
		})

		it('clears the marker and throws a safe error when the code is rejected', async () => {
			auth.verifyOtp.mockResolvedValue({
				data: {},
				error: new AuthApiError('Token has expired or is invalid', 403, 'otp_expired'),
			})
			await expect(authService.verifyRecoveryCode('a@b.co', '000000')).rejects.toMatchObject({
				kind: 'authentication',
				userMessage: copy.errors.invalidCode,
			})
			expect(readSecureStorage(MARKER)).toBeNull()
		})

		it('updates the password, clears the marker and signs out other sessions', async () => {
			resetSecureStorage({ [MARKER]: 'true' })
			auth.updateUser.mockResolvedValue({ data: {}, error: null })
			auth.signOut.mockResolvedValue({ error: null })
			await authService.updatePassword('newpass123')
			expect(auth.updateUser).toHaveBeenCalledWith({ password: 'newpass123' })
			expect(auth.signOut).toHaveBeenCalledWith({ scope: 'others' })
			expect(readSecureStorage(MARKER)).toBeNull()
		})

		it('still succeeds if other sessions could not be signed out', async () => {
			auth.updateUser.mockResolvedValue({ data: {}, error: null })
			auth.signOut.mockResolvedValue({ error: new AuthRetryableFetchError('offline', 0) })
			await expect(authService.updatePassword('newpass123')).resolves.toBeUndefined()
		})

		it('keeps the marker when the update fails, so the caller decides', async () => {
			resetSecureStorage({ [MARKER]: 'true' })
			auth.updateUser.mockResolvedValue({
				data: {},
				error: new AuthApiError('Same password', 422, 'same_password'),
			})
			await expect(authService.updatePassword('oldpass123')).rejects.toMatchObject({
				code: 'same_password',
			})
			expect(readSecureStorage(MARKER)).toBe('true')
			expect(auth.signOut).not.toHaveBeenCalled()
		})

		it('cancelling signs out locally and clears the marker, even if revocation fails', async () => {
			resetSecureStorage({ [MARKER]: 'true' })
			auth.signOut.mockResolvedValue({ error: new AuthRetryableFetchError('offline', 0) })
			await expect(authService.cancelRecovery()).resolves.toBeUndefined()
			expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
			expect(readSecureStorage(MARKER)).toBeNull()
		})

		it('reports whether a recovery was left pending', async () => {
			await expect(authService.hasPendingRecovery()).resolves.toBe(false)
			resetSecureStorage({ [MARKER]: 'true' })
			await expect(authService.hasPendingRecovery()).resolves.toBe(true)
		})
	})

	it('resends the sign-up code', async () => {
		auth.resend.mockResolvedValue({ data: {}, error: null })
		await authService.resendVerificationCode('a@b.co')
		expect(auth.resend).toHaveBeenCalledWith({ type: 'signup', email: 'a@b.co' })
	})

	it('signs out this device only', async () => {
		auth.signOut.mockResolvedValue({ error: null })
		await authService.signOut()
		expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
	})

	describe('changePassword', () => {
		const values = { currentPassword: 'oldpass123', password: 'newpass123' }

		it('proves the current password, then signs out every other session', async () => {
			auth.updateUser.mockResolvedValue({ data: {}, error: null })
			auth.signOut.mockResolvedValue({ error: null })
			await expect(authService.changePassword(values)).resolves.toEqual({
				otherSessionsEnded: true,
			})
			expect(auth.updateUser).toHaveBeenCalledWith({
				password: 'newpass123',
				current_password: 'oldpass123',
			})
			expect(auth.signOut).toHaveBeenCalledWith({ scope: 'others' })
		})

		it('still succeeds, and says so, if other sessions could not be signed out', async () => {
			auth.updateUser.mockResolvedValue({ data: {}, error: null })
			auth.signOut.mockResolvedValue({ error: new AuthRetryableFetchError('offline', 0) })
			await expect(authService.changePassword(values)).resolves.toEqual({
				otherSessionsEnded: false,
			})
		})

		it('reports a wrong current password and keeps other sessions', async () => {
			auth.updateUser.mockResolvedValue({
				data: { user: null },
				error: new AuthApiError(
					'Current password required when setting new password.',
					400,
					'current_password_invalid',
				),
			})
			await expect(authService.changePassword(values)).rejects.toMatchObject({
				kind: 'validation',
				userMessage: copy.errors.currentPasswordIncorrect,
			})
			expect(auth.signOut).not.toHaveBeenCalled()
		})
	})

	describe('signOutOtherSessions', () => {
		it('revokes the other sessions only', async () => {
			auth.signOut.mockResolvedValue({ error: null })
			await authService.signOutOtherSessions()
			expect(auth.signOut).toHaveBeenCalledWith({ scope: 'others' })
		})

		it('fails with a user-safe error', async () => {
			auth.signOut.mockResolvedValue({ error: new AuthRetryableFetchError('offline', 0) })
			await expect(authService.signOutOtherSessions()).rejects.toMatchObject({
				kind: 'network',
				userMessage: copy.errors.network,
			})
		})
	})

	describe('deleteAccount', () => {
		it('deletes the account on the server, then signs this device out', async () => {
			supabase.rpc.mockResolvedValue({ data: null, error: null })
			auth.signOut.mockResolvedValue({ error: null })
			await expect(authService.deleteAccount()).resolves.toBeUndefined()
			expect(supabase.rpc).toHaveBeenCalledWith('delete_account')
			expect(auth.signOut).toHaveBeenCalledTimes(1)
			expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
		})

		it('keeps the session when the server refuses, with a user-safe error', async () => {
			supabase.rpc.mockResolvedValue({
				data: null,
				error: { code: 'EL013', message: 'orders are still open', details: null, hint: null },
			})
			const promise = authService.deleteAccount()
			await expect(promise).rejects.toBeInstanceOf(AppError)
			await expect(promise).rejects.toMatchObject({
				code: 'EL013',
				userMessage: copy.errors.accountHasOpenOrders,
			})
			expect(auth.signOut).not.toHaveBeenCalled()
		})

		it('tries the local sign-out again when it fails, without failing the deletion', async () => {
			supabase.rpc.mockResolvedValue({ data: null, error: null })
			auth.signOut
				.mockRejectedValueOnce(new Error('storage unavailable'))
				.mockResolvedValueOnce({ error: null })
			await expect(authService.deleteAccount()).resolves.toBeUndefined()
			expect(auth.signOut).toHaveBeenCalledTimes(2)
			expect(auth.signOut).toHaveBeenNthCalledWith(2, { scope: 'local' })
		})

		it('still reports the deletion as done when this device cannot sign out', async () => {
			supabase.rpc.mockResolvedValue({ data: null, error: null })
			auth.signOut.mockResolvedValue({
				error: new AuthApiError('Internal error', 500, 'unexpected_failure'),
			})
			await expect(authService.deleteAccount()).resolves.toBeUndefined()
			expect(auth.signOut).toHaveBeenCalledTimes(2)
		})
	})
})
