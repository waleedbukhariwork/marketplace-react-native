import { act, renderHook } from '@testing-library/react-native'
import { router } from 'expo-router'

import { routes } from '@/config/routes'
import { clearAccountIntent, takeAccountIntent } from '@/features/auth/navigation/accountIntent'
import type { AppRoute } from '@/features/auth/navigation/resolveAppRoute'
import { copy } from '@/i18n'
import { AppError } from '@/lib/errors'

import { useAddToCart } from '../useAddToCart'

const mockAdd = jest.fn<Promise<void>, [string]>()
let mockRoute: AppRoute = 'customer'
let mockCartIds: ReadonlySet<string> = new Set()

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }))
jest.mock('@/features/auth/hooks/useAppRoute', () => ({ useAppRoute: () => mockRoute }))
jest.mock('../useCart', () => ({
	useCartActions: () => ({ add: mockAdd, setQuantity: jest.fn(), isUpdating: false }),
	useCartVariantIds: () => mockCartIds,
}))

beforeEach(() => {
	mockAdd.mockReset()
	mockRoute = 'customer'
	mockCartIds = new Set()
	clearAccountIntent()
})

describe('useAddToCart', () => {
	it('sends a guest to sign in and keeps the add for afterwards, without adding', async () => {
		mockRoute = 'guest'
		const { result } = await renderHook(() => useAddToCart())

		await act(async () => result.current.add('variant-1'))

		expect(mockAdd).not.toHaveBeenCalled()
		expect(router.push).toHaveBeenCalledWith(routes.signIn)
		expect(takeAccountIntent(Date.now())).toEqual({
			kind: 'perform',
			action: { type: 'addToCart', variantId: 'variant-1' },
		})
	})

	it('sends one add for a double tap while the request is in flight', async () => {
		let finish: () => void = () => {}
		mockAdd.mockImplementation(() => new Promise<void>((resolve) => (finish = resolve)))
		const { result } = await renderHook(() => useAddToCart())

		// Both taps use the handler from before the re-render, as a fast double tap does.
		const { add } = result.current
		await act(async () => {
			add('variant-1')
			add('variant-1')
		})
		expect(mockAdd).toHaveBeenCalledTimes(1)
		expect(result.current.adding).toBe(true)

		await act(async () => finish())
		expect(result.current.adding).toBe(false)
	})

	it('reports a variant as in the cart only when the account cart holds it', async () => {
		mockCartIds = new Set(['variant-1'])
		const { result } = await renderHook(() => useAddToCart())

		expect(result.current.isInCart('variant-1')).toBe(true)
		expect(result.current.isInCart('variant-2')).toBe(false)
	})

	it('shows the error and lets the buyer try again after a failure', async () => {
		mockAdd.mockRejectedValueOnce(
			new AppError('cart full', { kind: 'validation', userMessage: copy.errors.cartFull }),
		)
		const { result } = await renderHook(() => useAddToCart())

		await act(async () => result.current.add('variant-1'))
		expect(result.current.error).toBe(copy.errors.cartFull)
		expect(result.current.adding).toBe(false)

		mockAdd.mockResolvedValueOnce(undefined)
		await act(async () => result.current.add('variant-1'))
		expect(mockAdd).toHaveBeenCalledTimes(2)
		expect(result.current.error).toBeNull()
	})
})
