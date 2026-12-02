import {
	focusManager,
	onlineManager,
	QueryClientProvider,
	type QueryClient,
} from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import { mergeCart } from '@/features/cart/services/cartService'
import type { Cart } from '@/features/cart/types'
import { AppError } from '@/lib/errors'
import { queryKeys } from '@/lib/query/queryKeys'
import { writeDeviceValue } from '@/lib/storage/deviceStore'
import { createTestQueryClient } from '@/test-utils/renderWithProviders'

import { addGuestLine, clearGuestCart, getGuestCart } from '../guestCart'
import { useGuestCartMerge, useGuestCartMergeState } from '../guestCartMerge'

let mockUserId: string | null = 'user-a'

jest.mock('@/features/auth/hooks/useCustomerId', () => ({ useCustomerId: () => mockUserId }))
jest.mock('@/features/catalog/hooks/buyerCity', () => ({ useBuyerCityId: () => null }))
jest.mock('@/features/cart/services/cartService', () => ({ mergeCart: jest.fn() }))
jest.mock('@/lib/logger', () => ({ logger: { error: jest.fn(), warn: jest.fn() } }))
jest.mock('@/lib/storage/deviceStore', () => ({
	...jest.requireActual('@/lib/storage/deviceStore'),
	readDeviceValue: jest.fn(() => null),
	writeDeviceValue: jest.fn(),
	removeDeviceValue: jest.fn(),
}))

const mockMergeCart = jest.mocked(mergeCart)

const merged: Cart = {
	lines: [],
	itemCount: 1,
	subtotalMinor: 100000,
	currency: 'PKR',
	delivery: null,
	totalMinor: null,
}
const offline = () =>
	new AppError('fetch failed', { kind: 'network', userMessage: 'offline', code: undefined })

let queryClient: QueryClient
// Merges a test leaves in flight, settled afterwards so the next test starts from an idle merge.
let settleInFlight: (() => void)[] = []

function mergeInFlight(): Promise<Cart> {
	return new Promise((resolve) => settleInFlight.push(() => resolve(merged)))
}

async function setup() {
	return setupWith(createTestQueryClient())
}

async function setupWith(client: QueryClient) {
	queryClient = client
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	)
	return renderHook(
		() => {
			useGuestCartMerge('customer')
			return useGuestCartMergeState()
		},
		{ wrapper },
	)
}

beforeEach(() => {
	mockUserId = 'user-a'
	clearGuestCart()
	addGuestLine('variant-1', 2)
})

afterEach(async () => {
	await act(async () => settleInFlight.forEach((settle) => settle()))
	settleInFlight = []
	onlineManager.setOnline(true)
	focusManager.setFocused(undefined)
	jest.clearAllMocks()
})

describe('guest cart merge', () => {
	it('moves the device cart into the account and refreshes what priced it', async () => {
		addGuestLine('variant-2', 1)
		mockMergeCart.mockResolvedValueOnce(merged)
		jest.mocked(writeDeviceValue).mockClear()
		queryClient = createTestQueryClient()
		const invalidate = jest.spyOn(queryClient, 'invalidateQueries')
		const { result } = await setupWith(queryClient)

		expect(mockMergeCart).toHaveBeenCalledWith(
			[
				{ variantId: 'variant-1', quantity: 2 },
				{ variantId: 'variant-2', quantity: 1 },
			],
			null,
		)
		expect(getGuestCart()).toEqual([])
		// Both lines leave the device in one write.
		expect(writeDeviceValue).toHaveBeenCalledTimes(1)
		expect(queryClient.getQueryData(queryKeys.cart.own('user-a', null))).toEqual(merged)
		expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.checkout.quotes })
		expect(result.current).toMatchObject({ pending: false, failed: false, waitingCount: 0 })
	})

	it('is pending while the merge runs, so checkout waits for the complete cart', async () => {
		mockMergeCart.mockReturnValueOnce(mergeInFlight())
		const { result } = await setup()
		expect(result.current).toMatchObject({ pending: true, failed: false, waitingCount: 2 })
	})

	it('retries a failed merge when the device reconnects', async () => {
		mockMergeCart.mockRejectedValueOnce(offline()).mockResolvedValueOnce(merged)
		const { result } = await setup()
		expect(result.current.failed).toBe(true)
		expect(result.current.waitingCount).toBe(2)

		await act(async () => onlineManager.setOnline(false))
		await act(async () => onlineManager.setOnline(true))

		expect(mockMergeCart).toHaveBeenCalledTimes(2)
		expect(getGuestCart()).toEqual([])
		expect(queryClient.getQueryData(queryKeys.cart.own('user-a', null))).toEqual(merged)
		expect(result.current).toMatchObject({ pending: false, failed: false, waitingCount: 0 })
	})

	it('retries a failed merge when the app returns to the foreground', async () => {
		mockMergeCart.mockRejectedValueOnce(offline()).mockResolvedValueOnce(merged)
		const { result } = await setup()
		expect(result.current.failed).toBe(true)

		await act(async () => focusManager.setFocused(false))
		await act(async () => focusManager.setFocused(true))

		expect(mockMergeCart).toHaveBeenCalledTimes(2)
		expect(result.current.failed).toBe(false)
	})

	it('does not let one account’s failure block the next account', async () => {
		mockMergeCart.mockRejectedValueOnce(offline()).mockReturnValueOnce(mergeInFlight())
		const { result, rerender } = await setup()
		expect(result.current.failed).toBe(true)

		mockUserId = 'user-b'
		await rerender({})

		expect(mockMergeCart).toHaveBeenCalledTimes(2)
		expect(result.current).toMatchObject({ pending: true, failed: false })
	})

	it('never caches the merged cart for an account that signed out meanwhile', async () => {
		let finish: (cart: Cart) => void = () => {}
		mockMergeCart.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
		const { rerender } = await setup()
		expect(mockMergeCart).toHaveBeenCalledTimes(1)

		mockUserId = null
		await rerender({})
		await act(async () => finish(merged))

		expect(queryClient.getQueryData(queryKeys.cart.own('user-a', null))).toBeUndefined()
		// The lines are in that account now, so they leave the device either way.
		expect(getGuestCart()).toEqual([])
	})
})
