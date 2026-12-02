import { fireEvent, screen } from '@testing-library/react-native'

import { routes } from '@/config/routes'
import { addGuestLine, clearGuestCart } from '@/features/cart/hooks/guestCart'
import { quoteCart } from '@/features/cart/services/cartService'
import type { Cart } from '@/features/cart/types'
import { copy } from '@/i18n'
import { AppError } from '@/lib/errors'
import { renderWithQueryClient } from '@/test-utils/renderWithQueryClient'

import { CartScreen } from '../CartScreen'

const mockRequireAccount = jest.fn()

jest.mock('expo-router', () => ({ router: { navigate: jest.fn() }, useFocusEffect: jest.fn() }))
jest.mock('@/features/auth/hooks/useAppRoute', () => ({ useAppRoute: () => 'guest' }))
jest.mock('@/features/auth/hooks/useCustomerId', () => ({ useCustomerId: () => null }))
jest.mock('@/features/auth/hooks/useRequireAccount', () => ({
	useRequireAccount: () => mockRequireAccount,
}))
jest.mock('@/lib/storage/deviceStore', () => ({
	...jest.requireActual('@/lib/storage/deviceStore'),
	readDeviceValue: () => null,
	writeDeviceValue: () => undefined,
	removeDeviceValue: () => undefined,
}))
jest.mock('@/features/cart/services/cartService', () => ({
	addToCart: jest.fn(),
	getCart: jest.fn(),
	mergeCart: jest.fn(),
	quoteCart: jest.fn(),
	setCartQuantity: jest.fn(),
}))
jest.mock('@/features/catalog/services/deliveryService', () => ({
	getDeliveryEstimate: jest.fn(),
	listCities: jest.fn(),
}))

const t = copy.cart
const VARIANT_ID = '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d'

const priced: Cart = {
	lines: [
		{
			variantId: VARIANT_ID,
			quantity: 1,
			purchasableQuantity: 1,
			maxQuantity: 5,
			status: 'ok',
			unitPriceMinor: 5_999_900,
			compareAtMinor: null,
			addedPriceMinor: null,
			lineTotalMinor: 5_999_900,
			optionNames: [],
			optionValues: [],
			product: {
				id: '6b7c8d9e-0f1a-4b2c-9d3e-4f5a6b7c8d9e',
				slug: 'redmi-note-14',
				title: 'Redmi Note 14',
				brand: 'Xiaomi',
				price: { amountMinor: 5_999_900, compareAtMinor: null, currency: 'PKR' },
				inStock: true,
				rating: { average: 0, count: 0 },
				condition: 'new',
				conditionGrade: null,
				warranty: { type: 'brand_official', months: 12 },
				ptaStatus: 'approved',
				image: null,
			},
			store: { id: '7c8d9e0f-1a2b-4c3d-8e4f-5a6b7c8d9e0f', name: 'Tech Hub' },
		},
	],
	itemCount: 1,
	subtotalMinor: 5_999_900,
	currency: 'PKR',
	delivery: null,
	totalMinor: null,
}

beforeEach(() => clearGuestCart())

describe('CartScreen (guest)', () => {
	it('invites an empty cart to start shopping, without asking the server', async () => {
		await renderWithQueryClient(<CartScreen />)
		expect(screen.getByText(t.emptyTitle)).toBeOnTheScreen()
		expect(quoteCart).not.toHaveBeenCalled()
	})

	it('shows the priced lines and sends the guest to sign in on the way to checkout', async () => {
		addGuestLine(VARIANT_ID, 1)
		jest.mocked(quoteCart).mockResolvedValue(priced)
		await renderWithQueryClient(<CartScreen />)

		expect(await screen.findByText('Redmi Note 14')).toBeOnTheScreen()
		expect(screen.getByText(t.guestNote)).toBeOnTheScreen()

		await fireEvent.press(screen.getByRole('button', { name: t.checkout }))
		expect(mockRequireAccount).toHaveBeenCalledWith(routes.shopCheckout)
	})

	it('offers a retry when the cart cannot be priced', async () => {
		addGuestLine(VARIANT_ID, 1)
		jest
			.mocked(quoteCart)
			.mockRejectedValue(
				new AppError('failed', { kind: 'unexpected', userMessage: 'safe message' }),
			)
		await renderWithQueryClient(<CartScreen />)

		expect(await screen.findByText(t.loadFailedTitle)).toBeOnTheScreen()
		expect(screen.getByRole('button', { name: copy.common.tryAgain })).toBeOnTheScreen()
	})
})
