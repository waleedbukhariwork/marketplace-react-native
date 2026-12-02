import { fireEvent, screen } from '@testing-library/react-native'

import { listAddresses } from '@/features/addresses/services/addressService'
import type { Address } from '@/features/addresses/types'
import type { GuestCartMergeState } from '@/features/cart/hooks/guestCartMerge'
import { getCheckoutQuote } from '@/features/checkout/services/checkoutService'
import { copy } from '@/i18n'
import { renderWithQueryClient } from '@/test-utils/renderWithQueryClient'

import { CheckoutScreen } from '../CheckoutScreen'

jest.mock('expo-router', () => ({
	Stack: { Screen: () => null },
	router: { navigate: jest.fn(), push: jest.fn(), replace: jest.fn() },
	useFocusEffect: jest.fn(),
}))
jest.mock('@/features/auth/hooks/useAppRoute', () => ({ useAppRoute: () => 'customer' }))
jest.mock('@/features/auth/hooks/useCustomerId', () => ({ useCustomerId: () => 'user-a' }))
jest.mock('@/features/catalog/hooks/buyerCity', () => ({ useBuyerCityId: () => null }))
let mockMerge: GuestCartMergeState
jest.mock('@/features/cart/hooks/guestCartMerge', () => ({
	useGuestCartMergeState: () => mockMerge,
}))
jest.mock('@/features/addresses/services/addressService', () => ({ listAddresses: jest.fn() }))
jest.mock('@/features/cart/services/cartService', () => ({
	addToCart: jest.fn(),
	getCart: jest.fn(() => new Promise(() => {})),
	quoteCart: jest.fn(),
	setCartQuantity: jest.fn(),
}))
jest.mock('@/features/checkout/services/checkoutService', () => ({
	getCheckoutQuote: jest.fn(),
	getPlacedCheckout: jest.fn(),
	placeOrder: jest.fn(),
}))

const t = copy.checkout
const home: Address = {
	id: '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f',
	isDefault: true,
	label: 'home',
	recipientName: 'Ayesha Khan',
	phoneE164: '+923001234567',
	area: 'Gulberg',
	street: '12 Main Boulevard',
	landmark: null,
	postalCode: null,
	city: { id: '3e4f5a6b-7c8d-4e9f-8a1b-2c3d4e5f6a7b', name: 'Lahore', province: 'Punjab' },
}

beforeEach(() => {
	jest.mocked(listAddresses).mockResolvedValue([home])
})

describe('CheckoutScreen while a guest cart joins the account', () => {
	it('shows that the cart is being prepared and does not quote it yet', async () => {
		mockMerge = { pending: true, failed: false, waitingCount: 1, retry: jest.fn() }
		await renderWithQueryClient(<CheckoutScreen />)

		expect(await screen.findByRole('progressbar', { name: t.preparingCart })).toBeBusy()
		expect(getCheckoutQuote).not.toHaveBeenCalled()
	})

	it('explains a failed merge and retries it on request', async () => {
		const retry = jest.fn()
		mockMerge = { pending: false, failed: true, waitingCount: 1, retry }
		await renderWithQueryClient(<CheckoutScreen />)

		expect(screen.getByText(t.mergeFailedTitle)).toBeOnTheScreen()
		await fireEvent.press(screen.getByRole('button', { name: copy.common.tryAgain }))
		expect(retry).toHaveBeenCalledTimes(1)
		expect(getCheckoutQuote).not.toHaveBeenCalled()
	})
})
