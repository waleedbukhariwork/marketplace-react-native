import { renderHook, waitFor } from '@testing-library/react-native'

import { getOrder, getOrderCounts, listOrders } from '@/features/orders/services/orderService'
import { queryKeys } from '@/lib/query/queryKeys'
import { createTestQueryClient } from '@/test-utils/queryClients'
import { queryClientWrapper } from '@/test-utils/queryClientWrapper'

import { useOrder, useOrderCounts, useOrdersPage } from '../useOrders'

let mockUserId: string | null = 'user-1'

jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }))
jest.mock('@/features/auth/hooks/useCustomerId', () => ({ useCustomerId: () => mockUserId }))
jest.mock('@/features/orders/services/orderService', () => ({
	getOrder: jest.fn(),
	getOrderCounts: jest.fn(),
	listOrders: jest.fn(),
}))

const ORDER_ID = '4f5a6b7c-8d9e-4f0a-9b1c-2d3e4f5a6b7c'

beforeEach(() => {
	mockUserId = 'user-1'
	jest.mocked(listOrders).mockResolvedValue({ items: [], nextCursor: null })
	jest.mocked(getOrder).mockResolvedValue(null)
	jest.mocked(getOrderCounts).mockResolvedValue({
		processing: 1,
		on_the_way: 0,
		delivered: 0,
		cancelled: 0,
	})
})

afterEach(() => jest.clearAllMocks())

describe('order hooks', () => {
	it('caches each group of each account under its own key', async () => {
		const queryClient = createTestQueryClient()
		await renderHook(() => useOrdersPage('delivered'), { wrapper: queryClientWrapper(queryClient) })

		await waitFor(() =>
			expect(queryClient.getQueryData(queryKeys.orders.list('user-1', 'delivered'))).toBeDefined(),
		)
		expect(listOrders).toHaveBeenCalledWith('delivered', expect.objectContaining({ cursor: null }))
		expect(queryClient.getQueryData(queryKeys.orders.list('user-1', null))).toBeUndefined()
	})

	it('keys the order and the counts on the account', async () => {
		const queryClient = createTestQueryClient()
		const wrapper = queryClientWrapper(queryClient)
		await renderHook(() => useOrder(ORDER_ID), { wrapper })
		await renderHook(() => useOrderCounts(), { wrapper })

		await waitFor(() =>
			expect(queryClient.getQueryData(queryKeys.orders.counts('user-1'))).toBeDefined(),
		)
		expect(queryClient.getQueryState(queryKeys.orders.detail('user-1', ORDER_ID))?.status).toBe(
			'success',
		)
	})

	it('requests nothing without a signed-in customer', async () => {
		mockUserId = null
		const wrapper = queryClientWrapper(createTestQueryClient())
		await renderHook(() => useOrdersPage(null), { wrapper })
		await renderHook(() => useOrder(ORDER_ID), { wrapper })
		await renderHook(() => useOrderCounts(), { wrapper })

		expect(listOrders).not.toHaveBeenCalled()
		expect(getOrder).not.toHaveBeenCalled()
		expect(getOrderCounts).not.toHaveBeenCalled()
	})
})
