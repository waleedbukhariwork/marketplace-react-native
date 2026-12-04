import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { routes } from '@/config/routes'
import { clearCodeCooldowns } from '@/features/auth/hooks/codeCooldowns'
import { copy } from '@/i18n'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { emitAuthEvent, fakeSession, supabase } from '@/test-utils/supabaseMock'

import { ForgotPasswordScreen } from '../ForgotPasswordScreen'

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))
jest.mock('@/lib/supabase/secureSessionStorage', () =>
	jest.requireActual('@/test-utils/secureStorageMock'),
)
jest.mock('expo-router', () => ({
	router: { push: jest.fn(), replace: jest.fn() },
	useLocalSearchParams: jest.fn(() => ({ email: 'someone-else@b.co' })),
}))

const t = copy.auth.forgotPassword

beforeEach(() => clearCodeCooldowns())

describe('ForgotPasswordScreen', () => {
	it('sends a signed-in user with no usable email back to their account', async () => {
		const session = fakeSession()
		session.user.email = 'not an email'
		await renderWithProviders(<ForgotPasswordScreen />)
		await act(async () => emitAuthEvent('INITIAL_SESSION', session))

		expect(screen.queryByLabelText(copy.common.email)).toBeNull()
		await fireEvent.press(screen.getByRole('button', { name: t.backToAccount }))
		expect(router.replace).toHaveBeenCalledWith(routes.shopAccount)
	})

	it('lets a guest choose the email', async () => {
		await renderWithProviders(<ForgotPasswordScreen />)
		const email = screen.getByLabelText(copy.common.email)
		expect(email).toHaveDisplayValue('someone-else@b.co')
		expect(email.props.editable).toBe(true)
		expect(screen.getByText(t.subtitle)).toBeOnTheScreen()
	})

	it('sends a signed-in user’s code to their own email only', async () => {
		supabase.auth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null })
		const session = fakeSession()
		session.user.email = 'me@b.co'
		await renderWithProviders(<ForgotPasswordScreen />)
		await act(async () => emitAuthEvent('INITIAL_SESSION', session))

		const email = screen.getByLabelText(copy.common.email)
		expect(email).toHaveDisplayValue('me@b.co')
		expect(email.props.editable).toBe(false)
		expect(screen.getByText(t.signedInSubtitle)).toBeOnTheScreen()

		await fireEvent.press(screen.getByRole('button', { name: t.submit }))
		await waitFor(() => expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith('me@b.co'))
		expect(router.push).toHaveBeenCalledWith({
			pathname: routes.resetPassword,
			params: { email: 'me@b.co' },
		})
	})
})
