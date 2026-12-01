import { AuthApiError } from '@supabase/supabase-js'

import { copy } from '@/i18n'
import { AppError } from '@/lib/errors'
import { fakeSession, supabase } from '@/test-utils/supabaseMock'

import * as authService from '../authService'

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))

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

		it('requires verification when no session is returned (incl. obfuscated duplicates)', async () => {
			auth.signUp.mockResolvedValue({
				data: { user: { identities: [] }, session: null },
				error: null,
			})
			await expect(authService.signUp(values)).resolves.toEqual({
				status: 'verification_required',
				email: 'bilal@example.com',
			})
		})

		it('reports signed_in when confirmation is disabled', async () => {
			auth.signUp.mockResolvedValue({ data: { user: {}, session: fakeSession() }, error: null })
			await expect(authService.signUp(values)).resolves.toEqual({ status: 'signed_in' })
		})
	})

	describe('resetPassword', () => {
		it('verifies the recovery code then sets the new password', async () => {
			auth.verifyOtp.mockResolvedValue({ data: {}, error: null })
			auth.updateUser.mockResolvedValue({ data: {}, error: null })
			await authService.resetPassword('a@b.co', {
				code: '123456',
				password: 'newpass123',
				confirmPassword: 'newpass123',
			})
			expect(auth.verifyOtp).toHaveBeenCalledWith({
				email: 'a@b.co',
				token: '123456',
				type: 'recovery',
			})
			expect(auth.updateUser).toHaveBeenCalledWith({ password: 'newpass123' })
		})

		it('does not touch the password when the code is invalid', async () => {
			auth.verifyOtp.mockResolvedValue({
				data: {},
				error: new AuthApiError('Token has expired or is invalid', 403, 'otp_expired'),
			})
			await expect(
				authService.resetPassword('a@b.co', {
					code: '000000',
					password: 'newpass123',
					confirmPassword: 'newpass123',
				}),
			).rejects.toMatchObject({ kind: 'authentication' })
			expect(auth.updateUser).not.toHaveBeenCalled()
		})

		it('discards the recovery session if the password update fails', async () => {
			auth.verifyOtp.mockResolvedValue({ data: {}, error: null })
			auth.updateUser.mockResolvedValue({
				data: {},
				error: new AuthApiError('Same password', 422, 'same_password'),
			})
			auth.signOut.mockResolvedValue({ error: null })
			await expect(
				authService.resetPassword('a@b.co', {
					code: '123456',
					password: 'oldpass123',
					confirmPassword: 'oldpass123',
				}),
			).rejects.toMatchObject({ code: 'same_password' })
			expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
		})
	})

	it('signs out this device only', async () => {
		auth.signOut.mockResolvedValue({ error: null })
		await authService.signOut()
		expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
	})
})
