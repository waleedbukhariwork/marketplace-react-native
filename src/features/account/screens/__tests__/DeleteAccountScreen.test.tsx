import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { routes } from '@/config/routes'
import { copy, formatMessage } from '@/i18n'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { supabase } from '@/test-utils/supabaseMock'

import { DeleteAccountScreen } from '../DeleteAccountScreen'

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))
jest.mock('@/lib/supabase/secureSessionStorage', () =>
	jest.requireActual('@/test-utils/secureStorageMock'),
)
jest.mock('expo-router', () => ({ Stack: { Screen: () => null }, router: { push: jest.fn() } }))

const t = copy.deleteAccount
const auth = supabase.auth

const confirmField = () =>
	screen.getByLabelText(formatMessage(t.confirmLabel, { word: t.confirmWord }))
const deleteButton = () => screen.getByRole('button', { name: t.submit })

describe('DeleteAccountScreen', () => {
	it('explains what is deleted and what is kept', async () => {
		await renderWithProviders(<DeleteAccountScreen />)
		expect(screen.getByText(t.warning)).toBeOnTheScreen()
		expect(screen.getByText(t.deleted)).toBeOnTheScreen()
		expect(screen.getByText(t.kept)).toBeOnTheScreen()
	})

	it('cannot delete until the confirmation word is typed', async () => {
		await renderWithProviders(<DeleteAccountScreen />)
		expect(deleteButton()).toBeDisabled()

		await fireEvent.changeText(confirmField(), 'delete')
		expect(deleteButton()).toBeDisabled()
		await fireEvent(confirmField(), 'submitEditing')
		expect(supabase.rpc).not.toHaveBeenCalled()

		await fireEvent.changeText(confirmField(), ` ${t.confirmWord} `)
		expect(deleteButton()).toBeEnabled()
	})

	it('explains an open order and links to the orders', async () => {
		supabase.rpc.mockResolvedValue({
			data: null,
			error: { code: 'EL013', message: 'orders are still open', details: null, hint: null },
		})
		await renderWithProviders(<DeleteAccountScreen />)
		await fireEvent.changeText(confirmField(), t.confirmWord)
		await fireEvent.press(deleteButton())

		expect(await screen.findByRole('alert')).toHaveTextContent(copy.errors.accountHasOpenOrders)
		expect(screen.queryByText(/still open/)).toBeNull()
		expect(auth.signOut).not.toHaveBeenCalled()
		await fireEvent.press(screen.getByRole('button', { name: t.viewOrders }))
		expect(router.push).toHaveBeenCalledWith(routes.shopOrders)
	})

	it('deletes once, however often it is pressed, and signs this device out once', async () => {
		let finish: () => void = () => undefined
		supabase.rpc.mockReturnValue(
			new Promise((resolve) => {
				finish = () => resolve({ data: null, error: null })
			}),
		)
		auth.signOut.mockResolvedValue({ error: null })
		await renderWithProviders(<DeleteAccountScreen />)
		await fireEvent.changeText(confirmField(), t.confirmWord)
		await fireEvent.press(deleteButton())
		await fireEvent.press(deleteButton())
		await act(async () => finish())

		expect(supabase.rpc).toHaveBeenCalledTimes(1)
		expect(supabase.rpc).toHaveBeenCalledWith('delete_account')
		expect(auth.signOut).toHaveBeenCalledTimes(1)
		expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
		expect(screen.queryByRole('button', { name: t.viewOrders })).toBeNull()
	})
})
