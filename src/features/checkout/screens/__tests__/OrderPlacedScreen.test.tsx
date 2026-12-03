import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router, useLocalSearchParams } from 'expo-router'

import { hrefs, routes } from '@/config/routes'
import { getPlacedCheckout } from '@/features/checkout/services/checkoutService'
import type { PlacedCheckout, PlacedOrder } from '@/features/checkout/types'
import { copy } from '@/i18n'
import { renderWithQueryClient } from '@/test-utils/renderWithQueryClient'

import { OrderPlacedScreen } from '../OrderPlacedScreen'

jest.mock('expo-router', () => ({
	Stack: { Screen: () => null },
	router: { navigate: jest.fn(), push: jest.fn() },
	useLocalSearchParams: jest.fn(),
}))
jest.mock('@/features/auth/hooks/useCustomerId', () => ({ useCustomerId: () => 'user-a' }))
jest.mock('@/features/checkout/services/checkoutService', () => ({
	getCheckoutQuote: jest.fn(),
	getPlacedCheckout: jest.fn(),
	placeOrder: jest.fn(),
}))

const t = copy.orderPlaced
const CHECKOUT_ID = '4f5a6b7c-8d9e-4f0a-9b1c-2d3e4f5a6b7c'

const placedOrder = (id: string, store: string): PlacedOrder => ({
	id,
	number: 'EL-7K2M-QX9D',
	store: { id: `${id}-store`, name: store },
	subtotalMinor: 100_000,
	deliveryFeeMinor: 0,
	codAmountMinor: 100_000,
	earliestDate: '2026-12-03',
	latestDate: '2026-12-05',
	items: [],
})

const checkout = (orders: PlacedOrder[]): PlacedCheckout => ({
	id: CHECKOUT_ID,
	address: {
		id: '6b7c8d9e-0f1a-4b2c-9d3e-4f5a6b7c8d9e',
		label: 'home',
		recipientName: 'Ayesha Khan',
		phoneE164: '+923001234567',
		area: 'DHA Phase 5',
		street: 'House 12, Street 4',
		landmark: null,
		postalCode: null,
		city: { id: '7c8d9e0f-1a2b-4c3d-8e4f-5a6b7c8d9e0f', name: 'Lahore', province: 'Punjab' },
	},
	subtotalMinor: 100_000 * orders.length,
	deliveryFeeMinor: 0,
	totalMinor: 100_000 * orders.length,
	currency: 'PKR',
	orders,
})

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

	it('opens the order when one was placed', async () => {
		jest.mocked(useLocalSearchParams).mockReturnValue({ id: CHECKOUT_ID })
		jest.mocked(getPlacedCheckout).mockResolvedValue(checkout([placedOrder('order-1', 'Tech Hub')]))
		await renderWithQueryClient(<OrderPlacedScreen />)

		await fireEvent.press(await screen.findByRole('button', { name: t.viewOrder }))
		expect(router.push).toHaveBeenCalledWith(hrefs.order('order-1'))
	})

	it('opens the order history when the checkout split into several orders', async () => {
		jest.mocked(useLocalSearchParams).mockReturnValue({ id: CHECKOUT_ID })
		jest
			.mocked(getPlacedCheckout)
			.mockResolvedValue(
				checkout([placedOrder('order-1', 'Tech Hub'), placedOrder('order-2', 'Phone Point')]),
			)
		await renderWithQueryClient(<OrderPlacedScreen />)

		await fireEvent.press(await screen.findByRole('button', { name: t.viewOrders }))
		expect(router.push).toHaveBeenCalledWith(routes.shopOrders)
	})
})
