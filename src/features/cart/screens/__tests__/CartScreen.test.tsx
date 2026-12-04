import { fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { routes } from '@/config/routes'
import type { AppRoute } from '@/features/auth/navigation/resolveAppRoute'
import { getCart } from '@/features/cart/services/cartService'
import { copy, formatMessage } from '@/i18n'
import { AppError } from '@/lib/errors'
import { cartLine, cartOf } from '@/test-utils/cartFixtures'
import { renderWithQueryClient } from '@/test-utils/renderWithQueryClient'

import { CartScreen } from '../CartScreen'

const mockRequireAccount = jest.fn()
let mockRoute: AppRoute = 'customer'

jest.mock('expo-router', () => ({
	router: { navigate: jest.fn(), push: jest.fn() },
	useFocusEffect: jest.fn(),
}))
jest.mock('@/features/auth/hooks/useAppRoute', () => ({ useAppRoute: () => mockRoute }))
jest.mock('@/features/auth/hooks/useCustomerId', () => ({
	useCustomerId: () => (mockRoute === 'customer' ? 'buyer-1' : null),
}))
jest.mock('@/features/auth/hooks/useRequireAccount', () => ({
	useRequireAccount: () => mockRequireAccount,
}))
jest.mock('@/features/cart/services/cartService', () => ({
	addToCart: jest.fn(),
	getCart: jest.fn(),
	setCartQuantity: jest.fn(),
}))
jest.mock('@/features/catalog/services/deliveryService', () => ({
	getDeliveryEstimate: jest.fn(),
	listCities: jest.fn(),
}))

const t = copy.cart
const VARIANT_ID = '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d'

const priced = cartOf([
	cartLine(VARIANT_ID, {
		quantity: 1,
		purchasableQuantity: 1,
		unitPriceMinor: 5_999_900,
		addedPriceMinor: null,
		lineTotalMinor: 5_999_900,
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
	}),
])

beforeEach(() => {
	mockRoute = 'customer'
})

describe('CartScreen', () => {
	it('asks a guest to sign in instead of showing a cart, without asking the server', async () => {
		mockRoute = 'guest'
		await renderWithQueryClient(<CartScreen />)

		expect(screen.getByText(t.guestTitle)).toBeOnTheScreen()
		await fireEvent.press(screen.getByRole('button', { name: copy.account.signIn }))
		expect(router.push).toHaveBeenCalledWith(routes.signIn)
		expect(getCart).not.toHaveBeenCalled()
	})

	it('waits for a sign-in that is still resolving without asking for a cart', async () => {
		mockRoute = 'resolving'
		await renderWithQueryClient(<CartScreen />)

		expect(screen.queryByText(t.guestTitle)).toBeNull()
		expect(getCart).not.toHaveBeenCalled()
	})

	it('shows the customer’s priced lines and goes on to checkout', async () => {
		jest.mocked(getCart).mockResolvedValue(priced)
		await renderWithQueryClient(<CartScreen />)

		expect(await screen.findByText('Redmi Note 14')).toBeOnTheScreen()
		await fireEvent.press(screen.getByRole('button', { name: t.checkout }))
		expect(mockRequireAccount).toHaveBeenCalledWith(routes.shopCheckout)
	})

	it('names the product on its quantity control, which announces the quantity as its value', async () => {
		jest.mocked(getCart).mockResolvedValue(priced)
		await renderWithQueryClient(<CartScreen />)

		const stepper = await screen.findByRole('adjustable', {
			name: formatMessage(t.quantityOf, { title: 'Redmi Note 14' }),
		})
		expect(stepper).toHaveAccessibilityValue({ now: 1 })
	})

	it('offers a retry when the cart cannot be loaded', async () => {
		jest
			.mocked(getCart)
			.mockRejectedValue(
				new AppError('failed', { kind: 'unexpected', userMessage: 'safe message' }),
			)
		await renderWithQueryClient(<CartScreen />)

		expect(await screen.findByText(t.loadFailedTitle)).toBeOnTheScreen()
		expect(screen.getByRole('button', { name: copy.common.tryAgain })).toBeOnTheScreen()
	})
})
