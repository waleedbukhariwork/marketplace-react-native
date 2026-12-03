import { screen, waitFor } from '@testing-library/react-native'
import { useLocalSearchParams } from 'expo-router'

import { getOrder } from '@/features/orders/services/orderService'
import type { OrderDetail } from '@/features/orders/types'
import { copy, formatMessage, formatMoney } from '@/i18n'
import { renderWithQueryClient } from '@/test-utils/renderWithQueryClient'

import { OrderDetailScreen } from '../OrderDetailScreen'

jest.mock('expo-router', () => ({
	Stack: { Screen: () => null },
	router: { navigate: jest.fn() },
	useLocalSearchParams: jest.fn(),
}))
jest.mock('@/features/auth/hooks/useCustomerId', () => ({ useCustomerId: () => 'user-1' }))
jest.mock('@/features/orders/services/orderService', () => ({
	getOrder: jest.fn(),
	getOrderCounts: jest.fn(),
	listOrders: jest.fn(),
}))

const t = copy.orders.detail
const ORDER_ID = '4f5a6b7c-8d9e-4f0a-9b1c-2d3e4f5a6b7c'

const order: OrderDetail = {
	id: ORDER_ID,
	number: 'EL-7K2M-QX9D',
	status: 'shipped',
	statusGroup: 'on_the_way',
	storeName: 'Tech Hub',
	placedOn: '2026-12-01',
	address: {
		id: '6b7c8d9e-0f1a-4b2c-9d3e-4f5a6b7c8d9e',
		label: 'home',
		recipientName: 'Ayesha Khan',
		phoneE164: '+923001234567',
		area: 'DHA Phase 5',
		street: 'House 12, Street 4',
		landmark: null,
		postalCode: null,
		city: { id: '7c8d9e0f-1a2b-4c3d-8e4f-5a6b7c8d9e0f', name: 'Lahore', province: 'Punjab' },
	},
	subtotalMinor: 5_999_900,
	deliveryFeeMinor: 0,
	totalMinor: 5_999_900,
	currency: 'PKR',
	earliestDate: '2026-12-03',
	latestDate: '2026-12-05',
	items: [
		{
			id: '8d9e0f1a-2b3c-4d4e-9f5a-6b7c8d9e0f1a',
			title: 'Redmi Note 14',
			optionValues: ['Black'],
			imageSources: null,
			unitPriceMinor: 5_999_900,
			quantity: 1,
			lineTotalMinor: 5_999_900,
		},
	],
	timeline: [
		{ status: 'placed', on: '2026-12-01' },
		{ status: 'shipped', on: '2026-12-02' },
	],
}

afterEach(() => jest.clearAllMocks())

describe('OrderDetailScreen', () => {
	it('shows the order’s status history, items, address and payment', async () => {
		jest.mocked(useLocalSearchParams).mockReturnValue({ id: ORDER_ID })
		jest.mocked(getOrder).mockResolvedValue(order)
		await renderWithQueryClient(<OrderDetailScreen />)

		expect(await screen.findByText('Order EL-7K2M-QX9D')).toBeOnTheScreen()
		expect(screen.getByText('Shipped, Wed, 2 Dec')).toBeOnTheScreen()
		expect(screen.getByText('Placed, Tue, 1 Dec')).toBeOnTheScreen()
		expect(
			screen.getByLabelText(
				formatMessage(t.itemLabel, {
					title: 'Redmi Note 14',
					quantity: 1,
					total: formatMoney(5_999_900, 'PKR'),
				}),
			),
		).toBeOnTheScreen()
		expect(screen.getByText('Ayesha Khan')).toBeOnTheScreen()
		expect(screen.getByText(formatMoney(0, 'PKR'))).toBeOnTheScreen()
		expect(screen.getByText(t.cod)).toBeOnTheScreen()
	})

	it('says the order was not found when it is not the buyer’s', async () => {
		jest.mocked(useLocalSearchParams).mockReturnValue({ id: ORDER_ID })
		jest.mocked(getOrder).mockResolvedValue(null)
		await renderWithQueryClient(<OrderDetailScreen />)

		expect(await screen.findByText(t.notFoundTitle)).toBeOnTheScreen()
		await waitFor(() => expect(getOrder).toHaveBeenCalledWith(ORDER_ID, expect.anything()))
	})

	it('treats an id that is not a uuid as not found, without asking the server', async () => {
		jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'EL-7K2M-QX9D' })
		await renderWithQueryClient(<OrderDetailScreen />)

		expect(screen.getByText(t.notFoundTitle)).toBeOnTheScreen()
		expect(getOrder).not.toHaveBeenCalled()
	})
})
