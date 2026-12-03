import { AuthApiError } from '@supabase/supabase-js'
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { Alert, type AlertButton } from 'react-native'

import { routes } from '@/config/routes'
import { copy } from '@/i18n'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { supabase } from '@/test-utils/supabaseMock'

import { SecurityScreen } from '../SecurityScreen'

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))
jest.mock('@/lib/supabase/secureSessionStorage', () =>
	jest.requireActual('@/test-utils/secureStorageMock'),
)
jest.mock('expo-router', () => ({ Stack: { Screen: () => null }, router: { push: jest.fn() } }))

const t = copy.security
const auth = supabase.auth

async function fill({
	current = 'oldpass123',
	password = 'newpass123',
	confirm = password,
}: { current?: string; password?: string; confirm?: string } = {}) {
	await fireEvent.changeText(screen.getByLabelText(t.changePassword.currentPassword), current)
	await fireEvent.changeText(screen.getByLabelText(t.changePassword.newPassword), password)
	await fireEvent.changeText(screen.getByLabelText(t.changePassword.confirmPassword), confirm)
}

const submit = () => fireEvent.press(screen.getByRole('button', { name: t.changePassword.submit }))

describe('SecurityScreen', () => {
	describe('change password', () => {
		it('validates before calling Supabase', async () => {
			await renderWithProviders(<SecurityScreen />)
			await submit()
			expect(await screen.findByText(copy.validation.currentPasswordRequired)).toBeOnTheScreen()
			expect(auth.updateUser).not.toHaveBeenCalled()
		})

		it('shows a wrong current password without raw server text, and keeps the form', async () => {
			auth.updateUser.mockResolvedValue({
				data: { user: null },
				error: new AuthApiError(
					'Current password required when setting new password.',
					400,
					'current_password_invalid',
				),
			})
			await renderWithProviders(<SecurityScreen />)
			await fill()
			await submit()

			expect(await screen.findByRole('alert')).toHaveTextContent(
				copy.errors.currentPasswordIncorrect,
			)
			expect(screen.queryByText(/Current password required/)).toBeNull()
			expect(screen.getByLabelText(t.changePassword.newPassword)).toHaveDisplayValue('newpass123')
			expect(auth.signOut).not.toHaveBeenCalled()
		})

		it('changes it once, signs out other sessions, clears the form and confirms', async () => {
			let finish: () => void = () => undefined
			auth.updateUser.mockReturnValue(
				new Promise((resolve) => {
					finish = () => resolve({ data: { user: {} }, error: null })
				}),
			)
			auth.signOut.mockResolvedValue({ error: null })
			await renderWithProviders(<SecurityScreen />)
			await fill()
			await submit()
			await submit()
			await act(async () => finish())

			expect(await screen.findByText(t.changePassword.changed)).toBeOnTheScreen()
			expect(auth.updateUser).toHaveBeenCalledTimes(1)
			expect(auth.updateUser).toHaveBeenCalledWith({
				password: 'newpass123',
				current_password: 'oldpass123',
			})
			expect(auth.signOut).toHaveBeenCalledWith({ scope: 'others' })
			expect(screen.getByLabelText(t.changePassword.currentPassword)).toHaveDisplayValue('')
			expect(screen.getByLabelText(t.changePassword.newPassword)).toHaveDisplayValue('')
			expect(screen.getByLabelText(t.changePassword.confirmPassword)).toHaveDisplayValue('')
		})

		it('says so when the other sessions could not be signed out', async () => {
			auth.updateUser.mockResolvedValue({ data: { user: {} }, error: null })
			auth.signOut.mockResolvedValue({
				error: new AuthApiError('Internal error', 500, 'unexpected_failure'),
			})
			await renderWithProviders(<SecurityScreen />)
			await fill()
			await submit()
			expect(await screen.findByText(t.changePassword.changedOthersKept)).toBeOnTheScreen()
		})

		it('opens the existing reset flow for a forgotten password', async () => {
			await renderWithProviders(<SecurityScreen />)
			await fireEvent.press(screen.getByRole('button', { name: t.changePassword.forgotPassword }))
			expect(router.push).toHaveBeenCalledWith(routes.forgotPassword)
		})
	})

	it('opens account deletion from the bottom of the screen', async () => {
		await renderWithProviders(<SecurityScreen />)
		await fireEvent.press(screen.getByRole('button', { name: t.deleteAccount.action }))
		expect(router.push).toHaveBeenCalledWith(routes.shopDeleteAccount)
	})

	describe('sign out other devices', () => {
		function pressConfirm(): void {
			const buttons = jest.mocked(Alert.alert).mock.calls[0]?.[2] as AlertButton[]
			buttons.find((button) => button.style === 'destructive')?.onPress?.()
		}

		beforeEach(() => jest.spyOn(Alert, 'alert').mockImplementation(() => undefined))

		it('asks first and does nothing when cancelled', async () => {
			await renderWithProviders(<SecurityScreen />)
			await fireEvent.press(screen.getByRole('button', { name: t.otherDevices.action }))
			expect(Alert.alert).toHaveBeenCalledWith(
				t.otherDevices.confirm.title,
				t.otherDevices.confirm.message,
				expect.any(Array),
			)
			expect(auth.signOut).not.toHaveBeenCalled()
		})

		it('signs out the other sessions once confirmed', async () => {
			auth.signOut.mockResolvedValue({ error: null })
			await renderWithProviders(<SecurityScreen />)
			await fireEvent.press(screen.getByRole('button', { name: t.otherDevices.action }))
			await act(async () => {
				pressConfirm()
				pressConfirm()
			})

			expect(await screen.findByText(t.otherDevices.done)).toBeOnTheScreen()
			expect(auth.signOut).toHaveBeenCalledTimes(1)
			expect(auth.signOut).toHaveBeenCalledWith({ scope: 'others' })
		})

		it('shows a user-safe error when it fails', async () => {
			auth.signOut.mockResolvedValue({
				error: new AuthApiError('Too many requests', 429, 'over_request_rate_limit'),
			})
			await renderWithProviders(<SecurityScreen />)
			await fireEvent.press(screen.getByRole('button', { name: t.otherDevices.action }))
			await act(async () => pressConfirm())
			await waitFor(() =>
				expect(screen.getByRole('alert')).toHaveTextContent(copy.errors.rateLimited),
			)
		})
	})
})
