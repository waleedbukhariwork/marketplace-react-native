import { AuthApiError } from '@supabase/supabase-js'
import { fireEvent, screen, waitFor } from '@testing-library/react-native'

import { copy } from '@/i18n'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { supabase } from '@/test-utils/supabaseMock'

import { SignInScreen } from '../SignInScreen'

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))
jest.mock('expo-router', () => ({
	router: { push: jest.fn(), replace: jest.fn() },
	useLocalSearchParams: () => ({}),
}))

const submit = () => fireEvent.press(screen.getByRole('button', { name: copy.auth.signIn.submit }))

describe('SignInScreen', () => {
	it('renders the form', async () => {
		await renderWithProviders(<SignInScreen />)
		expect(screen.getByRole('header', { name: copy.auth.signIn.title })).toBeOnTheScreen()
		expect(screen.getByLabelText(copy.common.email)).toBeOnTheScreen()
		expect(screen.getByLabelText(copy.auth.signIn.password)).toBeOnTheScreen()
	})

	it('shows validation errors and does not call Supabase for empty input', async () => {
		await renderWithProviders(<SignInScreen />)
		await submit()
		expect(await screen.findByText(copy.validation.emailRequired)).toBeOnTheScreen()
		expect(screen.getByText(copy.validation.passwordRequired)).toBeOnTheScreen()
		expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled()
	})

	it('shows a loading state while signing in', async () => {
		supabase.auth.signInWithPassword.mockReturnValue(new Promise(() => {}))
		await renderWithProviders(<SignInScreen />)
		await fireEvent.changeText(screen.getByLabelText(copy.common.email), 'Ayesha@Example.com')
		await fireEvent.changeText(screen.getByLabelText(copy.auth.signIn.password), 'secret123')
		await submit()

		await waitFor(() => expect(screen.getByTestId('button-spinner')).toBeOnTheScreen())
		expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
			email: 'ayesha@example.com',
			password: 'secret123',
		})
	})

	it('shows a safe error message when sign-in fails', async () => {
		supabase.auth.signInWithPassword.mockResolvedValue({
			data: { session: null },
			error: new AuthApiError('Invalid login credentials', 400, 'invalid_credentials'),
		})
		await renderWithProviders(<SignInScreen />)
		await fireEvent.changeText(screen.getByLabelText(copy.common.email), 'a@b.co')
		await fireEvent.changeText(screen.getByLabelText(copy.auth.signIn.password), 'wrong')
		await submit()

		expect(await screen.findByRole('alert')).toHaveTextContent(copy.errors.invalidCredentials)
	})
})
