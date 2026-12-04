import { fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { hrefs, routes } from '@/config/routes'
import type { ProductCard } from '@/features/catalog/types'
import { listWishlist, listWishlistIds } from '@/features/wishlist/services/wishlistService'
import type { WishlistItem } from '@/features/wishlist/types'
import { copy, formatMessage } from '@/i18n'
import { renderWithQueryClient } from '@/test-utils/renderWithQueryClient'

import { WishlistScreen } from '../WishlistScreen'

let mockRoute = 'customer'
const mockAdd = jest.fn()

jest.mock('expo-router', () => ({ router: { push: jest.fn(), navigate: jest.fn() } }))
jest.mock('@/features/auth/hooks/useAppRoute', () => ({ useAppRoute: () => mockRoute }))
jest.mock('@/features/auth/hooks/useCustomerId', () => ({
	...jest.requireActual('@/features/auth/hooks/useCustomerId'),
	useCustomerId: () => (mockRoute === 'customer' ? 'user-1' : null),
}))
jest.mock('@/features/auth/hooks/useRequireAccount', () => ({
	useAccountAction: () => (_action: unknown, run: () => void) => run(),
}))
jest.mock('@/features/cart/hooks/useAddToCart', () => ({
	useAddToCart: () => ({ add: mockAdd, adding: false, isInCart: () => false, error: null }),
}))
jest.mock('@/features/wishlist/services/wishlistService', () => ({
	listWishlist: jest.fn(),
	listWishlistIds: jest.fn(),
	removeFromWishlist: jest.fn(),
	saveToWishlist: jest.fn(),
}))

const t = copy.wishlist
const VARIANT_ID = '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d'

const card = (id: string, title: string, inStock = true): ProductCard => ({
	id,
	slug: title.toLowerCase().replaceAll(' ', '-'),
	title,
	brand: 'Xiaomi',
	price: { amountMinor: 5_999_900, compareAtMinor: null, currency: 'PKR' },
	inStock,
	rating: { average: 0, count: 0 },
	condition: 'new',
	conditionGrade: null,
	warranty: { type: 'brand_official', months: 12 },
	ptaStatus: 'approved',
	image: null,
})

const item = (product: ProductCard, singleVariantId: string | null): WishlistItem => ({
	productId: product.id,
	savedAt: '2026-12-01T10:00:00Z',
	savedPriceMinor: product.price.amountMinor,
	product,
	singleVariantId,
})

function showSaved(items: WishlistItem[]) {
	jest.mocked(listWishlistIds).mockResolvedValue(items.map((entry) => entry.productId))
	jest.mocked(listWishlist).mockResolvedValue({ items, nextCursor: null })
}

beforeEach(() => {
	mockRoute = 'customer'
})

describe('WishlistScreen', () => {
	it('asks a guest to sign in and never requests a wishlist', async () => {
		mockRoute = 'guest'
		await renderWithQueryClient(<WishlistScreen />)

		expect(screen.getByText(t.guestTitle)).toBeOnTheScreen()
		await fireEvent.press(screen.getByRole('button', { name: copy.account.signIn }))
		expect(router.push).toHaveBeenCalledWith(routes.signIn)
		expect(listWishlist).not.toHaveBeenCalled()
		expect(listWishlistIds).not.toHaveBeenCalled()
	})

	it('adds a single-variant product to the cart in one tap', async () => {
		const phone = card('6b7c8d9e-0f1a-4b2c-9d3e-4f5a6b7c8d9e', 'Redmi Note 14')
		showSaved([item(phone, VARIANT_ID)])
		await renderWithQueryClient(<WishlistScreen />)

		await fireEvent.press(
			await screen.findByRole('button', {
				name: formatMessage(t.addToCartLabel, { title: phone.title }),
			}),
		)

		expect(mockAdd).toHaveBeenCalledWith(VARIANT_ID)
		expect(screen.getByText(t.savedCountOne)).toBeOnTheScreen()
	})

	it('sends the buyer to choose options when the product has several variants', async () => {
		const laptop = card('7c8d9e0f-1a2b-4c3d-8e4f-5a6b7c8d9e0f', 'Zenbook 14')
		showSaved([item(laptop, null)])
		await renderWithQueryClient(<WishlistScreen />)

		await fireEvent.press(
			await screen.findByRole('button', {
				name: formatMessage(t.chooseOptionsLabel, { title: laptop.title }),
			}),
		)

		expect(router.push).toHaveBeenCalledWith(hrefs.product(laptop.slug))
		expect(mockAdd).not.toHaveBeenCalled()
	})

	it('offers nothing to add when the product is out of stock', async () => {
		showSaved([item(card('8d9e0f1a-2b3c-4d4e-9f5a-6b7c8d9e0f1a', 'Galaxy A56', false), VARIANT_ID)])
		await renderWithQueryClient(<WishlistScreen />)

		expect(await screen.findByRole('button', { name: t.outOfStock })).toBeDisabled()
	})
})
