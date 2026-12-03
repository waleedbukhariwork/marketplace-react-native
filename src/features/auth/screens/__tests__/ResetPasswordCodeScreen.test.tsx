import { AuthApiError } from '@supabase/supabase-js'
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { useLocalSearchParams } from 'expo-router'

import { clearCodeCooldowns } from '@/features/auth/hooks/codeCooldowns'
import { copy } from '@/i18n'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { readSecureStorage, resetSecureStorage } from '@/test-utils/secureStorageMock'
import { emitAuthEvent, fakeSession, supabase } from '@/test-utils/supabaseMock'

import { ResetPasswordCodeScreen } from '../ResetPasswordCodeScreen'

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))
jest.mock('@/lib/supabase/secureSessionStorage', () =>
	jest.requireActual('@/test-utils/secureStorageMock'),
)
jest.mock('expo-router', () => ({
	router: { push: jest.fn(), replace: jest.fn() },
	useLocalSearchParams: jest.fn(() => ({ email: 'a@b.co' })),
}))

const t = copy.auth.resetPassword
const codeInput = () => screen.getByLabelText(`${t.code}, 6 digits`)

beforeEach(() => {
	clearCodeCooldowns()
	resetSecureStorage()
})

describe('ResetPasswordCodeScreen', () => {
	it('verifies the code as a recovery code', async () => {
		supabase.auth.verifyOtp.mockResolvedValue({ data: {}, error: null })
		await renderWithProviders(<ResetPasswordCodeScreen />)
		expect(screen.getByRole('header', { name: t.title })).toBeOnTheScreen()

		await fireEvent.changeText(codeInput(), '482915')
		await waitFor(() =>
			expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({
				email: 'a@b.co',
				token: '482915',
				type: 'recovery',
			}),
		)
		expect(readSecureStorage('electra.auth.recovery-pending')).toBe('true')
	})

	it('shows the expired-code error with resend available', async () => {
		supabase.auth.verifyOtp.mockResolvedValue({
			data: {},
			error: new AuthApiError('Token has expired or is invalid', 403, 'otp_expired'),
		})
		supabase.auth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null })
		await renderWithProviders(<ResetPasswordCodeScreen />)
		await fireEvent.changeText(codeInput(), '000000')

		expect(await screen.findByRole('alert')).toHaveTextContent(copy.errors.invalidCode)
		const resend = screen.getByRole('button', { name: copy.auth.resendCode.action })
		expect(resend).toBeEnabled()
		await fireEvent.press(resend)
		await waitFor(() => expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith('a@b.co'))
	})

	it('resets only the signed-in account, whatever the link says', async () => {
		supabase.auth.verifyOtp.mockResolvedValue({ data: {}, error: null })
		jest.mocked(useLocalSearchParams).mockReturnValue({ email: 'someone-else@b.co' })
		await renderWithProviders(<ResetPasswordCodeScreen />)
		const session = fakeSession()
		session.user.email = 'Me@B.co'
		await act(async () => emitAuthEvent('INITIAL_SESSION', session))

		expect(screen.queryByRole('button', { name: t.changeEmail })).toBeNull()
		await fireEvent.changeText(codeInput(), '482915')
		await waitFor(() =>
			expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({
				email: 'me@b.co',
				token: '482915',
				type: 'recovery',
			}),
		)
	})

	it('asks to start again when the email param is missing or invalid', async () => {
		jest.mocked(useLocalSearchParams).mockReturnValue({ email: 'not-an-email' })
		await renderWithProviders(<ResetPasswordCodeScreen />)
		expect(screen.getByText(copy.auth.missingEmail.title)).toBeOnTheScreen()
		expect(supabase.auth.verifyOtp).not.toHaveBeenCalled()
	})
})
