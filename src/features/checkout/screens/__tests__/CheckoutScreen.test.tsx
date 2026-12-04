import { fireEvent, screen, waitFor, within } from '@testing-library/react-native'

import { listAddresses } from '@/features/addresses/services/addressService'
import type { Address } from '@/features/addresses/types'
import { getCheckoutQuote } from '@/features/checkout/services/checkoutService'
import type { CheckoutQuote } from '@/features/checkout/types'
import { copy } from '@/i18n'
import { cartLine } from '@/test-utils/cartFixtures'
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
jest.mock('@/features/addresses/services/addressService', () => ({ listAddresses: jest.fn() }))
jest.mock('@/features/cart/services/cartService', () => ({
	addToCart: jest.fn(),
	getCart: jest.fn(() => new Promise(() => {})),
	setCartQuantity: jest.fn(),
}))
jest.mock('@/features/checkout/services/checkoutService', () => ({
	getCheckoutQuote: jest.fn(),
	getPlacedCheckout: jest.fn(),
	placeOrder: jest.fn(),
}))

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

function quoteFor({ isDefault: _isDefault, ...address }: Address): CheckoutQuote {
	return {
		address,
		cart: {
			lines: [cartLine('variant-1')],
			itemCount: 1,
			subtotalMinor: 200000,
			currency: 'PKR',
			delivery: null,
			totalMinor: 200000,
		},
		packages: [],
		payment: { maxCodTotalMinor: 50_000_000 },
		canPlace: true,
		blocker: null,
	}
}

beforeEach(() => {
	jest.mocked(listAddresses).mockResolvedValue([home])
})

describe('CheckoutScreen', () => {
	it('quotes the cart for the default address as soon as it opens', async () => {
		jest.mocked(getCheckoutQuote).mockReturnValue(new Promise(() => {}))
		await renderWithQueryClient(<CheckoutScreen />)

		await waitFor(() => expect(getCheckoutQuote).toHaveBeenCalledWith(home.id, expect.anything()))
	})

	it('opens the address picker outside the scroll view, so its taps reach it', async () => {
		jest.mocked(getCheckoutQuote).mockResolvedValue(quoteFor(home))
		await renderWithQueryClient(<CheckoutScreen />)

		await fireEvent.press(await screen.findByRole('button', { name: copy.checkout.changeLabel }))
		const sheetTitle = { name: copy.addresses.picker.title }
		expect(screen.getByRole('header', sheetTitle)).toBeOnTheScreen()
		expect(within(screen.getByTestId('screen-scroll')).queryByRole('header', sheetTitle)).toBeNull()
	})

	it('says too many orders are waiting, without a count, when the open-order limit blocks it', async () => {
		jest
			.mocked(getCheckoutQuote)
			.mockResolvedValue({ ...quoteFor(home), canPlace: false, blocker: 'cod_open_limit' })
		await renderWithQueryClient(<CheckoutScreen />)

		expect(await screen.findByText(copy.checkout.codOpenLimit)).toBeOnTheScreen()
		expect(copy.checkout.codOpenLimit).not.toMatch(/\{count\}|one of them/)
		expect(screen.getByRole('button', { name: copy.checkout.placeUnavailable })).toBeDisabled()
	})
})
