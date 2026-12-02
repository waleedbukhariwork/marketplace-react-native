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
import { createTestQueryClient } from '@/test-utils/renderWithProviders'

import { addGuestLine, getGuestCart, setGuestQuantity } from '../guestCart'
import { resetGuestCartMerge, useGuestCartMerge, useGuestCartMergeState } from '../guestCartMerge'

let mockUserId: string | null = 'user-a'

jest.mock('@/features/auth/hooks/useCustomerId', () => ({ useCustomerId: () => mockUserId }))
jest.mock('@/features/catalog/hooks/buyerCity', () => ({ useBuyerCityId: () => null }))
jest.mock('@/features/cart/services/cartService', () => ({ mergeCart: jest.fn() }))
jest.mock('@/lib/logger', () => ({ logger: { error: jest.fn(), warn: jest.fn() } }))
jest.mock('@/lib/storage/deviceStore', () => ({
	...jest.requireActual('@/lib/storage/deviceStore'),
	readDeviceValue: jest.fn(() => null),
	writeDeviceValue: jest.fn(),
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

async function setup() {
	queryClient = createTestQueryClient()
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
	resetGuestCartMerge()
	getGuestCart().forEach((line) => setGuestQuantity(line.variantId, 0))
	addGuestLine('variant-1', 2)
})

afterEach(() => {
	queryClient.clear()
	onlineManager.setOnline(true)
	focusManager.setFocused(undefined)
	jest.clearAllMocks()
})

describe('guest cart merge', () => {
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
		mockMergeCart.mockRejectedValueOnce(offline()).mockReturnValueOnce(new Promise(() => {}))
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
