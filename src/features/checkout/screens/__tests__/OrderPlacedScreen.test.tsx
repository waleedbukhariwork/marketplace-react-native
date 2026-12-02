import { screen, waitFor } from '@testing-library/react-native'
import { useLocalSearchParams } from 'expo-router'

import { getPlacedCheckout } from '@/features/checkout/services/checkoutService'
import { copy } from '@/i18n'
import { renderWithQueryClient } from '@/test-utils/renderWithQueryClient'

import { OrderPlacedScreen } from '../OrderPlacedScreen'

jest.mock('expo-router', () => ({
	Stack: { Screen: () => null },
	router: { navigate: jest.fn() },
	useLocalSearchParams: jest.fn(),
}))
jest.mock('@/features/auth/hooks/useCustomerId', () => ({ useCustomerId: () => 'user-a' }))
jest.mock('@/features/checkout/services/checkoutService', () => ({
	getCheckoutQuote: jest.fn(),
	getPlacedCheckout: jest.fn(),
	placeOrder: jest.fn(),
}))

const t = copy.orderPlaced

describe('OrderPlacedScreen', () => {
	it('treats an id that is not a uuid as an order that does not exist, without asking the server', async () => {
		jest.mocked(useLocalSearchParams).mockReturnValue({ id: '../../etc' })
		await renderWithQueryClient(<OrderPlacedScreen />)
		expect(screen.getByText(t.notFoundTitle)).toBeOnTheScreen()
		expect(getPlacedCheckout).not.toHaveBeenCalled()
	})

	it('says the order was not found when it is not the buyer’s', async () => {
		jest
			.mocked(useLocalSearchParams)
			.mockReturnValue({ id: '4f5a6b7c-8d9e-4f0a-9b1c-2d3e4f5a6b7c' })
		jest.mocked(getPlacedCheckout).mockResolvedValue(null)
		await renderWithQueryClient(<OrderPlacedScreen />)
		expect(await screen.findByText(t.notFoundTitle)).toBeOnTheScreen()
		await waitFor(() =>
			expect(getPlacedCheckout).toHaveBeenCalledWith(
				'4f5a6b7c-8d9e-4f0a-9b1c-2d3e4f5a6b7c',
				expect.anything(),
			),
		)
	})
})
