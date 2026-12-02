import { AuthApiError } from '@supabase/supabase-js'
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'

import { copy } from '@/i18n'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { emitAuthEvent, fakeSession, supabase } from '@/test-utils/supabaseMock'

import { NewPasswordScreen } from '../NewPasswordScreen'

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))
jest.mock('@/lib/supabase/secureSessionStorage', () =>
	jest.requireActual('@/test-utils/secureStorageMock'),
)

const t = copy.auth.newPassword

async function renderInRecovery() {
	await renderWithProviders(<NewPasswordScreen />)
	const session = fakeSession()
	session.user.email = 'a@b.co'
	await act(async () => emitAuthEvent('PASSWORD_RECOVERY', session))
}

async function fill(password: string, confirmPassword = password) {
	await fireEvent.changeText(screen.getByLabelText(t.newPassword), password)
	await fireEvent.changeText(screen.getByLabelText(t.confirmPassword), confirmPassword)
}

const submit = () => fireEvent.press(screen.getByRole('button', { name: t.submit }))

describe('NewPasswordScreen', () => {
	it('names the account from the session, not a route param', async () => {
		await renderInRecovery()
		expect(screen.getByText('Set a new password for a@b.co.')).toBeOnTheScreen()
	})

	it('updates the requirement checklist as the user types', async () => {
		await renderInRecovery()
		await fireEvent.changeText(screen.getByLabelText(t.newPassword), 'abc')
		expect(screen.getByLabelText('At least one letter: met')).toBeOnTheScreen()
		expect(screen.getByLabelText('At least one number: not met yet')).toBeOnTheScreen()
		expect(screen.getByLabelText('At least 8 characters: not met yet')).toBeOnTheScreen()
	})

	it('does not call Supabase for mismatched passwords', async () => {
		await renderInRecovery()
		await fill('newpass123', 'newpass124')
		await submit()
		expect(await screen.findByText(copy.validation.passwordsDoNotMatch)).toBeOnTheScreen()
		expect(supabase.auth.updateUser).not.toHaveBeenCalled()
	})

	it('sets the new password once', async () => {
		supabase.auth.updateUser.mockReturnValue(new Promise(() => {}))
		await renderInRecovery()
		await fill('newpass123')
		await submit()
		await waitFor(() =>
			expect(supabase.auth.updateUser).toHaveBeenCalledWith({ password: 'newpass123' }),
		)
		await submit()
		expect(supabase.auth.updateUser).toHaveBeenCalledTimes(1)
	})

	it('keeps the user on this step after a fixable error', async () => {
		supabase.auth.updateUser.mockResolvedValue({
			data: {},
			error: new AuthApiError('Same password', 422, 'same_password'),
		})
		await renderInRecovery()
		await fill('oldpass123')
		await submit()
		expect(await screen.findByRole('alert')).toHaveTextContent(copy.errors.samePassword)
		expect(supabase.auth.signOut).not.toHaveBeenCalled()
	})

	it('cancelling discards the recovery session', async () => {
		supabase.auth.signOut.mockResolvedValue({ error: null })
		await renderInRecovery()
		await fireEvent.press(screen.getByRole('button', { name: t.cancel }))
		await waitFor(() => expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' }))
	})
})
