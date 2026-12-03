import { fireEvent, screen } from '@testing-library/react-native'
import { router, useLocalSearchParams } from 'expo-router'

import { hrefs } from '@/config/routes'
import { getOrderCounts, listOrders } from '@/features/orders/services/orderService'
import type { OrderSummary } from '@/features/orders/types'
import { copy, formatMessage } from '@/i18n'
import { renderWithQueryClient } from '@/test-utils/renderWithQueryClient'

import { OrdersScreen } from '../OrdersScreen'

jest.mock('expo-router', () => ({
	Stack: { Screen: () => null },
	router: { push: jest.fn(), navigate: jest.fn(), setParams: jest.fn() },
	useFocusEffect: jest.fn(),
	useLocalSearchParams: jest.fn(() => ({})),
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

afterEach(() => {
	jest.clearAllMocks()
	jest.mocked(useLocalSearchParams).mockReturnValue({})
})

describe('OrdersScreen', () => {
	it('lists the buyer’s orders and opens one', async () => {
		jest.mocked(listOrders).mockResolvedValue({ items: [order], nextCursor: null })
		await renderWithQueryClient(<OrdersScreen />)

		expect(await screen.findByText('Redmi Note 14')).toBeOnTheScreen()
		expect(screen.getByText(t.statuses.shipped)).toBeOnTheScreen()
		await fireEvent.press(screen.getByRole('button', { name: /^Order EL-7K2M-QX9D from Tech Hub/ }))
		expect(router.push).toHaveBeenCalledWith(hrefs.order(order.id))
	})

	it('shows the counts and puts the chosen group in the URL', async () => {
		jest.mocked(listOrders).mockResolvedValue({ items: [order], nextCursor: null })
		await renderWithQueryClient(<OrdersScreen />)

		const onTheWay = formatMessage(t.groupWithCount, { label: t.groups.on_the_way, count: '1' })
		await fireEvent.press(await screen.findByRole('radio', { name: onTheWay }))
		expect(router.setParams).toHaveBeenCalledWith({ status: 'on_the_way' })

		await fireEvent.press(screen.getByRole('radio', { name: t.all }))
		expect(router.setParams).toHaveBeenLastCalledWith({ status: undefined })
		expect(listOrders).toHaveBeenCalledWith(null, expect.anything())
	})

	it('lists the group named in the URL', async () => {
		jest.mocked(useLocalSearchParams).mockReturnValue({ status: 'on_the_way' })
		jest.mocked(listOrders).mockResolvedValue({ items: [order], nextCursor: null })
		await renderWithQueryClient(<OrdersScreen />)

		const onTheWay = formatMessage(t.groupWithCount, { label: t.groups.on_the_way, count: '1' })
		expect(await screen.findByRole('radio', { name: onTheWay })).toBeChecked()
		expect(listOrders).toHaveBeenCalledWith('on_the_way', expect.objectContaining({ cursor: null }))
		expect(listOrders).not.toHaveBeenCalledWith(null, expect.anything())
	})

	it('shows every order for an unknown group in the URL', async () => {
		jest.mocked(useLocalSearchParams).mockReturnValue({ status: 'lost' })
		jest.mocked(listOrders).mockResolvedValue({ items: [order], nextCursor: null })
		await renderWithQueryClient(<OrdersScreen />)

		expect(await screen.findByRole('radio', { name: t.all })).toBeChecked()
		expect(listOrders).toHaveBeenCalledWith(null, expect.anything())
	})

	it('explains an empty group', async () => {
		jest.mocked(listOrders).mockResolvedValue({ items: [], nextCursor: null })
		await renderWithQueryClient(<OrdersScreen />)
		expect(await screen.findByText(t.empty.all.title)).toBeOnTheScreen()
		await screen.unmount()

		jest.mocked(useLocalSearchParams).mockReturnValue({ status: 'cancelled' })
		await renderWithQueryClient(<OrdersScreen />)

		expect(await screen.findByText(t.empty.cancelled.title)).toBeOnTheScreen()
		expect(screen.queryByRole('button', { name: t.startShopping })).toBeNull()
	})
})
