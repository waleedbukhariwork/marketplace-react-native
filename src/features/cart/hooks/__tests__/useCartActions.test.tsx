import { onlineManager, QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import { setCartQuantity } from '@/features/cart/services/cartService'
import type { Cart, CartLine } from '@/features/cart/types'
import { AppError } from '@/lib/errors'
import { createQueryClient } from '@/lib/query/queryClient'
import { queryKeys } from '@/lib/query/queryKeys'

import { useCartActions } from '../useCart'

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))
jest.mock('@/features/auth/hooks/useAppRoute', () => ({ useAppRoute: () => 'customer' }))
let mockUserId: string | null = 'user-1'

jest.mock('@/features/auth/hooks/useCustomerId', () => ({ useCustomerId: () => mockUserId }))
jest.mock('@/features/catalog/hooks/buyerCity', () => ({ useBuyerCityId: () => null }))
jest.mock('../guestCart', () => ({ addGuestLine: jest.fn(), setGuestQuantity: jest.fn() }))
jest.mock('@/features/cart/services/cartService', () => ({
	addToCart: jest.fn(),
	getCart: jest.fn(() => new Promise(() => {})),
	quoteCart: jest.fn(),
	setCartQuantity: jest.fn(),
}))

const mockSetCartQuantity = jest.mocked(setCartQuantity)

const line: CartLine = {
	variantId: 'variant-1',
	quantity: 2,
	purchasableQuantity: 2,
	maxQuantity: 5,
	status: 'ok',
	unitPriceMinor: 100000,
	compareAtMinor: null,
	addedPriceMinor: 100000,
	lineTotalMinor: 200000,
	optionNames: [],
	optionValues: [],
	product: null,
	store: null,
}
const accepted: Cart = {
	lines: [line],
	itemCount: 2,
	subtotalMinor: 200000,
	currency: 'PKR',
	delivery: null,
	totalMinor: null,
}
const key = queryKeys.cart.own('user-1', null)

let queryClient: QueryClient

async function setup() {
	// The app's client: mutations fail at once offline instead of pausing.
	queryClient = createQueryClient()
	queryClient.setQueryData(key, accepted)
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	)
	const { result, rerender } = await renderHook(() => useCartActions(), { wrapper })
	return { queryClient, result, rerender }
}

const quantityIn = (cart: Cart | undefined) => cart?.lines[0]?.quantity

afterEach(() => {
	// Its caches keep garbage-collection timers that would hold Jest open.
	queryClient.clear()
	onlineManager.setOnline(true)
	mockUserId = 'user-1'
	jest.clearAllMocks()
})

describe('useCartActions quantity changes', () => {
	it('shows the new quantity while the change is on its way', async () => {
		mockSetCartQuantity.mockImplementation(() => new Promise(() => {}))
		const { queryClient, result } = await setup()

		await act(async () => void result.current.setQuantity('variant-1', 3).catch(() => {}))

		expect(quantityIn(queryClient.getQueryData<Cart>(key))).toBe(3)
	})

	it('restores the accepted cart when the change fails offline', async () => {
		onlineManager.setOnline(false)
		mockSetCartQuantity.mockRejectedValue(
			new AppError('offline', { kind: 'network', userMessage: 'offline' }),
		)
		const { queryClient, result } = await setup()

		await act(async () => {
			await expect(result.current.setQuantity('variant-1', 3)).rejects.toBeInstanceOf(AppError)
		})

		expect(queryClient.getQueryData<Cart>(key)).toEqual(accepted)
	})

	it('restores a removed line when the removal fails', async () => {
		mockSetCartQuantity.mockRejectedValue(
			new AppError('failed', { kind: 'unexpected', userMessage: 'failed' }),
		)
		const { queryClient, result } = await setup()

		await act(async () => {
			await expect(result.current.setQuantity('variant-1', 0)).rejects.toBeInstanceOf(AppError)
		})

		expect(queryClient.getQueryData<Cart>(key)).toEqual(accepted)
	})

	it('keeps the server cart when the change succeeds', async () => {
		const priced: Cart = { ...accepted, lines: [{ ...line, quantity: 3 }], itemCount: 3 }
		mockSetCartQuantity.mockResolvedValue(priced)
		const { queryClient, result } = await setup()

		await act(async () => result.current.setQuantity('variant-1', 3))

		expect(queryClient.getQueryData<Cart>(key)).toEqual(priced)
	})

	it('never writes the response into the cache after the buyer signed out', async () => {
		let finish: (cart: Cart) => void = () => {}
		mockSetCartQuantity.mockImplementation(() => new Promise((resolve) => (finish = resolve)))
		const { queryClient, result, rerender } = await setup()
		let change: Promise<void> = Promise.resolve()
		await act(async () => {
			change = result.current.setQuantity('variant-1', 3)
		})

		// Sign-out: AuthProvider clears the cache and the hook re-renders without a customer.
		mockUserId = null
		queryClient.clear()
		await rerender({})
		await act(async () => {
			finish({ ...accepted, itemCount: 3 })
			await change
		})

		expect(queryClient.getQueryData(key)).toBeUndefined()
		expect(queryClient.getQueryData(queryKeys.cart.own('', null))).toBeUndefined()
	})
})

describe('useCartActions overlapping quantity changes', () => {
	function deferred() {
		let resolve: (cart: Cart) => void = () => {}
		let reject: (error: unknown) => void = () => {}
		const promise = new Promise<Cart>((onResolve, onReject) => {
			resolve = onResolve
			reject = onReject
		})
		return { promise, resolve, reject }
	}
	const pricedAt = (quantity: number): Cart => ({
		...accepted,
		lines: [{ ...line, quantity }],
		itemCount: quantity,
	})
	const failed = () => new AppError('failed', { kind: 'unexpected', userMessage: 'failed' })

	async function changeTwice() {
		const first = deferred()
		const second = deferred()
		mockSetCartQuantity
			.mockImplementationOnce(() => first.promise)
			.mockImplementationOnce(() => second.promise)
		const hook = await setup()
		const settled: Promise<unknown>[] = []
		await act(async () => {
			settled.push(hook.result.current.setQuantity('variant-1', 3).catch(() => {}))
			settled.push(hook.result.current.setQuantity('variant-1', 4).catch(() => {}))
		})
		expect(quantityIn(hook.queryClient.getQueryData<Cart>(key))).toBe(4)
		return { ...hook, first, second, settled }
	}

	it('keeps showing the later change when the earlier one succeeds first', async () => {
		const { queryClient, first, second, settled } = await changeTwice()

		await act(async () => first.resolve(pricedAt(3)))
		expect(quantityIn(queryClient.getQueryData<Cart>(key))).toBe(4)

		await act(async () => {
			second.resolve(pricedAt(4))
			await Promise.all(settled)
		})
		expect(queryClient.getQueryData<Cart>(key)).toEqual(pricedAt(4))
	})

	it('keeps the later change when the earlier one fails, and restores the accepted cart if both fail', async () => {
		const { queryClient, first, second, settled } = await changeTwice()

		await act(async () => first.reject(failed()))
		expect(quantityIn(queryClient.getQueryData<Cart>(key))).toBe(4)

		await act(async () => {
			second.reject(failed())
			await Promise.all(settled)
		})
		expect(queryClient.getQueryData<Cart>(key)).toEqual(accepted)
	})

	it('falls back to the cart the server accepted last when a later change fails', async () => {
		const { queryClient, first, second, settled } = await changeTwice()

		await act(async () => first.resolve(pricedAt(3)))
		await act(async () => {
			second.reject(failed())
			await Promise.all(settled)
		})
		expect(queryClient.getQueryData<Cart>(key)).toEqual(pricedAt(3))
	})
})
