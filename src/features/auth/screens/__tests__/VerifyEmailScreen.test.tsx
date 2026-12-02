import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js'
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native'

import { clearCodeCooldowns, startCodeCooldown } from '@/features/auth/hooks/codeCooldowns'
import { copy } from '@/i18n'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { supabase } from '@/test-utils/supabaseMock'

import { VerifyEmailScreen } from '../VerifyEmailScreen'

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))
jest.mock('@/lib/supabase/secureSessionStorage', () =>
	jest.requireActual('@/test-utils/secureStorageMock'),
)
jest.mock('expo-router', () => ({
	router: { push: jest.fn(), replace: jest.fn() },
	useLocalSearchParams: () => ({ email: 'a@b.co' }),
}))

const t = copy.auth.verifyEmail
const EMAIL = 'a@b.co'

const codeInput = () => screen.getByLabelText(`${t.code}, 6 digits`)
const verifyButton = () => screen.getByRole('button', { name: t.submit })
const resendButton = (name: string | RegExp = copy.auth.resendCode.action) =>
	screen.getByRole('button', { name })

beforeEach(() => clearCodeCooldowns())

describe('VerifyEmailScreen code entry', () => {
	it('verifies exactly once when the sixth digit is typed', async () => {
		supabase.auth.verifyOtp.mockReturnValue(new Promise(() => {}))
		await renderWithProviders(<VerifyEmailScreen />)

		await fireEvent.changeText(codeInput(), '48291')
		expect(supabase.auth.verifyOtp).not.toHaveBeenCalled()

		await fireEvent.changeText(codeInput(), '482915')
		await waitFor(() => expect(supabase.auth.verifyOtp).toHaveBeenCalledTimes(1))
		expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({
			email: EMAIL,
			token: '482915',
			type: 'email',
		})

		// While verifying, neither the field nor the button can start another request.
		await waitFor(() => expect(codeInput()).toBeDisabled())
		expect(verifyButton()).toBeDisabled()
		await fireEvent.press(verifyButton())
		expect(supabase.auth.verifyOtp).toHaveBeenCalledTimes(1)
	})

	it('accepts a pasted code with separators', async () => {
		supabase.auth.verifyOtp.mockReturnValue(new Promise(() => {}))
		await renderWithProviders(<VerifyEmailScreen />)
		await fireEvent.changeText(codeInput(), '482 915')
		await waitFor(() =>
			expect(supabase.auth.verifyOtp).toHaveBeenCalledWith(
				expect.objectContaining({ token: '482915' }),
			),
		)
	})

	it('shows the mapped error for a rejected code and lets the user retry in place', async () => {
		supabase.auth.verifyOtp.mockResolvedValueOnce({
			data: {},
			error: new AuthApiError('Token has expired or is invalid', 403, 'otp_expired'),
		})
		await renderWithProviders(<VerifyEmailScreen />)
		await fireEvent.changeText(codeInput(), '000000')

		expect(await screen.findByRole('alert')).toHaveTextContent(copy.errors.invalidCode)
		await waitFor(() => expect(codeInput()).toHaveDisplayValue(''))
		expect(codeInput()).toBeEnabled()

		supabase.auth.verifyOtp.mockReturnValue(new Promise(() => {}))
		await fireEvent.changeText(codeInput(), '482915')
		await waitFor(() => expect(supabase.auth.verifyOtp).toHaveBeenCalledTimes(2))
	})

	it('keeps the digits after a network failure so the button can retry', async () => {
		supabase.auth.verifyOtp.mockResolvedValueOnce({
			data: {},
			error: new AuthRetryableFetchError('Failed to fetch', 0),
		})
		await renderWithProviders(<VerifyEmailScreen />)
		await fireEvent.changeText(codeInput(), '482915')

		expect(await screen.findByRole('alert')).toHaveTextContent(copy.errors.network)
		expect(codeInput()).toHaveDisplayValue('482915')

		supabase.auth.verifyOtp.mockReturnValue(new Promise(() => {}))
		await fireEvent.press(verifyButton())
		await waitFor(() => expect(supabase.auth.verifyOtp).toHaveBeenCalledTimes(2))
	})

	it('validates an incomplete code without calling Supabase', async () => {
		await renderWithProviders(<VerifyEmailScreen />)
		await fireEvent.changeText(codeInput(), '123')
		await fireEvent.press(verifyButton())
		expect(await screen.findByText('Enter the 6-digit code from your email')).toBeOnTheScreen()
		expect(supabase.auth.verifyOtp).not.toHaveBeenCalled()
	})
})

describe('VerifyEmailScreen resend', () => {
	it('confirms a resend and starts the cooldown', async () => {
		supabase.auth.resend.mockResolvedValue({ data: {}, error: null })
		await renderWithProviders(<VerifyEmailScreen />)
		await fireEvent.press(resendButton())

		expect(await screen.findByText(copy.auth.resendCode.sent)).toBeOnTheScreen()
		expect(supabase.auth.resend).toHaveBeenCalledWith({ type: 'signup', email: EMAIL })
		expect(screen.getByText('Resend code in 1:00')).toBeOnTheScreen()
		expect(resendButton(/available in 60 seconds/)).toBeDisabled()
	})

	it('disables resend and shows the mapped message when the server rate-limits', async () => {
		supabase.auth.resend.mockResolvedValue({
			data: {},
			error: new AuthApiError('Email rate limit exceeded', 429, 'over_email_send_rate_limit'),
		})
		await renderWithProviders(<VerifyEmailScreen />)
		await fireEvent.press(resendButton())

		const notice = await screen.findByTestId('resend-error')
		expect(within(notice).getByText(copy.errors.emailRateLimited)).toBeOnTheScreen()
		expect(screen.getByText('Resend code in 5:00')).toBeOnTheScreen()
		expect(resendButton(/available in 300 seconds/)).toBeDisabled()
	})

	it('continues the cooldown started by sign-up, across remounts', async () => {
		startCodeCooldown('signup', EMAIL, 60_000, Date.now() - 18_000)
		const first = await renderWithProviders(<VerifyEmailScreen />)
		expect(screen.getByText('Resend code in 0:42')).toBeOnTheScreen()
		await first.unmount()

		await renderWithProviders(<VerifyEmailScreen />)
		expect(screen.getByText('Resend code in 0:42')).toBeOnTheScreen()
		await fireEvent.press(resendButton(/available in 42 seconds/))
		expect(supabase.auth.resend).not.toHaveBeenCalled()
	})
})
