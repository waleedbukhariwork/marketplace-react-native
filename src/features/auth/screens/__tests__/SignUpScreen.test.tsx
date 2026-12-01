import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router, useLocalSearchParams } from 'expo-router'

import { copy } from '@/i18n'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { supabase } from '@/test-utils/supabaseMock'

import { SignUpScreen } from '../SignUpScreen'

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))
jest.mock('expo-router', () => ({
	router: { push: jest.fn(), replace: jest.fn() },
	useLocalSearchParams: jest.fn(() => ({})),
}))

const t = copy.auth.signUp

async function fillForm(overrides: Record<string, string> = {}) {
	const values = {
		[t.fullName]: 'Bilal Ahmed',
		[copy.common.email]: 'bilal@example.com',
		[t.password]: 'secret123',
		[t.confirmPassword]: 'secret123',
		...overrides,
	}
	for (const [label, value] of Object.entries(values)) {
		await fireEvent.changeText(screen.getByLabelText(label), value)
	}
}

const submit = () => fireEvent.press(screen.getByRole('button', { name: t.submit }))

describe('SignUpScreen', () => {
	it('preselects the account type from the route', async () => {
		jest.mocked(useLocalSearchParams).mockReturnValue({ accountType: 'vendor' })
		await renderWithProviders(<SignUpScreen />)
		expect(screen.getByTestId('account-type-vendor')).toBeChecked()
		expect(screen.getByTestId('account-type-customer')).not.toBeChecked()
	})

	it('rejects mismatched passwords before calling Supabase', async () => {
		await renderWithProviders(<SignUpScreen />)
		await fillForm({ [t.confirmPassword]: 'different1' })
		await submit()
		expect(await screen.findByText(copy.validation.passwordsDoNotMatch)).toBeOnTheScreen()
		expect(supabase.auth.signUp).not.toHaveBeenCalled()
	})

	it('sends the selected account type and routes to email verification', async () => {
		jest.mocked(useLocalSearchParams).mockReturnValue({})
		supabase.auth.signUp.mockResolvedValue({ data: { user: {}, session: null }, error: null })
		await renderWithProviders(<SignUpScreen />)
		await fireEvent.press(screen.getByTestId('account-type-vendor'))
		await fillForm()
		await submit()

		await waitFor(() =>
			expect(router.replace).toHaveBeenCalledWith({
				pathname: '/verify-email',
				params: { email: 'bilal@example.com' },
			}),
		)
		expect(supabase.auth.signUp).toHaveBeenCalledWith(
			expect.objectContaining({
				options: { data: { full_name: 'Bilal Ahmed', account_type: 'vendor' } },
			}),
		)
	})
})
