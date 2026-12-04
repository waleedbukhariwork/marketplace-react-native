import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'

import { addToCart } from '@/features/cart/services/cartService'
import type { ProductCard } from '@/features/catalog/types'
import { copy, formatMessage } from '@/i18n'
import { AppError } from '@/lib/errors'
import { renderWithQueryClient } from '@/test-utils/renderWithQueryClient'

import { WishlistItemActions } from '../WishlistItemActions'

jest.mock('expo-router', () => ({ router: { push: jest.fn(), navigate: jest.fn() } }))
jest.mock('@/features/auth/hooks/useAppRoute', () => ({ useAppRoute: () => 'customer' }))
jest.mock('@/features/auth/hooks/useCustomerId', () => ({ useCustomerId: () => 'buyer-1' }))
jest.mock('@/features/cart/services/cartService', () => ({
	addToCart: jest.fn(),
	getCart: jest.fn(() => new Promise(() => {})),
	setCartQuantity: jest.fn(),
}))

const VARIANT_ID = '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d'

const phone: ProductCard = {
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
}

it('alerts a failed add, as the heart on the same tile does, instead of a caption', async () => {
	const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
	jest
		.mocked(addToCart)
		.mockRejectedValue(new AppError('failed', { kind: 'unexpected', userMessage: 'safe message' }))
	await renderWithQueryClient(<WishlistItemActions product={phone} singleVariantId={VARIANT_ID} />)

	await fireEvent.press(
		screen.getByRole('button', {
			name: formatMessage(copy.wishlist.addToCartLabel, { title: phone.title }),
		}),
	)

	await waitFor(() => expect(alert).toHaveBeenCalledWith(copy.cart.addFailedTitle, 'safe message'))
	expect(screen.queryByText('safe message')).toBeNull()
})
