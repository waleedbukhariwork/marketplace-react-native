import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'

import { hrefs } from '@/config/routes'
import { getOrderCounts, listOrders } from '@/features/orders/services/orderService'
import type { OrderSummary } from '@/features/orders/types'
import { copy, formatMessage } from '@/i18n'
import { renderWithQueryClient } from '@/test-utils/renderWithQueryClient'

import { OrdersScreen } from '../OrdersScreen'

jest.mock('expo-router', () => ({
	Stack: { Screen: () => null },
	router: { push: jest.fn(), navigate: jest.fn() },
	useFocusEffect: jest.fn(),
}))
jest.mock('@/features/auth/hooks/useCustomerId', () => ({ useCustomerId: () => 'user-1' }))
jest.mock('@/features/orders/services/orderService', () => ({
	getOrder: jest.fn(),
	getOrderCounts: jest.fn(),
	listOrders: jest.fn(),
}))

const t = copy.orders

const order: OrderSummary = {
	id: '4f5a6b7c-8d9e-4f0a-9b1c-2d3e4f5a6b7c',
	number: 'EL-7K2M-QX9D',
	status: 'shipped',
	statusGroup: 'on_the_way',
	storeName: 'Tech Hub',
	placedOn: '2026-12-01',
	totalMinor: 6_199_900,
	currency: 'PKR',
	itemCount: 2,
	earliestDate: '2026-12-03',
	latestDate: '2026-12-05',
	firstItem: { title: 'Redmi Note 14', imageSources: null },
}

beforeEach(() => {
	jest.mocked(getOrderCounts).mockResolvedValue({
		processing: 0,
		on_the_way: 1,
		delivered: 0,
		cancelled: 0,
	})
})

afterEach(() => jest.clearAllMocks())

describe('OrdersScreen', () => {
	it('lists the buyer’s orders and opens one', async () => {
		jest.mocked(listOrders).mockResolvedValue({ items: [order], nextCursor: null })
		await renderWithQueryClient(<OrdersScreen />)

		expect(await screen.findByText('Redmi Note 14')).toBeOnTheScreen()
		expect(screen.getByText(t.statuses.shipped)).toBeOnTheScreen()
		await fireEvent.press(screen.getByRole('button', { name: /^Order EL-7K2M-QX9D from Tech Hub/ }))
		expect(router.push).toHaveBeenCalledWith(hrefs.order(order.id))
	})

	it('asks for the chosen group and shows its counts', async () => {
		jest.mocked(listOrders).mockResolvedValue({ items: [order], nextCursor: null })
		await renderWithQueryClient(<OrdersScreen />)

		const onTheWay = formatMessage(t.groupWithCount, { label: t.groups.on_the_way, count: '1' })
		await fireEvent.press(await screen.findByRole('radio', { name: onTheWay }))

		await waitFor(() =>
			expect(listOrders).toHaveBeenCalledWith(
				'on_the_way',
				expect.objectContaining({ cursor: null }),
			),
		)
		expect(listOrders).toHaveBeenCalledWith(null, expect.anything())
		expect(screen.getByRole('radio', { name: onTheWay })).toBeChecked()
	})

	it('explains an empty group', async () => {
		jest.mocked(listOrders).mockResolvedValue({ items: [], nextCursor: null })
		await renderWithQueryClient(<OrdersScreen />)
		expect(await screen.findByText(t.empty.all.title)).toBeOnTheScreen()

		await fireEvent.press(screen.getByRole('radio', { name: /^Cancelled & returns/ }))

		expect(await screen.findByText(t.empty.cancelled.title)).toBeOnTheScreen()
		expect(screen.queryByRole('button', { name: t.startShopping })).toBeNull()
	})
})
