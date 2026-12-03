import {
	orderCountsRowSchema,
	orderDetailRowSchema,
	orderPageSchema,
	parseStatusGroupParam,
	toOrderDetail,
	toOrderSummary,
} from '../orderSchemas'

const imageUrl = (path: string) => `https://cdn.test/${path}`

const summaryRow = {
	id: '4f5a6b7c-8d9e-4f0a-9b1c-2d3e4f5a6b7c',
	number: 'EL-7K2M-QX9D',
	status: 'shipped',
	status_group: 'on_the_way',
	store: { id: '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d', name: 'Tech Hub' },
	placed_on: '2026-12-01',
	cod_amount_minor: 6_199_900,
	currency: 'PKR',
	item_count: 2,
	min_date: '2026-12-03',
	max_date: '2026-12-05',
	first_item: { title: 'Redmi Note 14', image_key: 'products/redmi-note-14/front' },
}

const detailRow = {
	...summaryRow,
	address: {
		id: '6b7c8d9e-0f1a-4b2c-9d3e-4f5a6b7c8d9e',
		label: 'home',
		recipient_name: 'Ayesha Khan',
		phone_e164: '+923001234567',
		area: 'DHA Phase 5',
		street: 'House 12, Street 4',
		landmark: null,
		postal_code: null,
		city: { id: '7c8d9e0f-1a2b-4c3d-8e4f-5a6b7c8d9e0f', name: 'Lahore', province: 'Punjab' },
	},
	subtotal_minor: 5_999_900,
	delivery_fee_minor: 200_000,
	payment_method: 'cod',
	items: [
		{
			id: '8d9e0f1a-2b3c-4d4e-9f5a-6b7c8d9e0f1a',
			title: 'Redmi Note 14',
			option_values: ['Black', '256 GB'],
			image_key: null,
			unit_price_minor: 5_999_900,
			quantity: 1,
			line_total_minor: 5_999_900,
		},
	],
	timeline: [
		{ status: 'placed', on: '2026-12-01' },
		{ status: 'shipped', on: '2026-12-02' },
	],
}

describe('order schemas', () => {
	it('maps a history row with its thumbnail renditions', () => {
		const page = orderPageSchema.parse({ items: [summaryRow], next_cursor: 'abc' })
		const [row] = page.items
		if (!row) throw new Error('expected a row')
		const order = toOrderSummary(row, imageUrl)

		expect(page.nextCursor).toBe('abc')
		expect(order).toMatchObject({
			number: 'EL-7K2M-QX9D',
			statusGroup: 'on_the_way',
			storeName: 'Tech Hub',
			totalMinor: 6_199_900,
			earliestDate: '2026-12-03',
		})
		expect(order.firstItem?.imageSources?.[0]?.uri).toMatch(
			/^https:\/\/cdn\.test\/products\/redmi-note-14\/front\/\d+\.webp$/,
		)
	})

	it.each([
		['an unknown status', { status: 'lost' }],
		['an unknown group', { status_group: 'pending' }],
		['a malformed order number', { number: 'EL-1' }],
		['a date that is not a calendar day', { placed_on: '2026-12-01T10:00:00Z' }],
		['a negative amount', { cod_amount_minor: -1 }],
	])('rejects a row with %s', (_, change) => {
		expect(
			orderPageSchema.safeParse({ items: [{ ...summaryRow, ...change }], next_cursor: null })
				.success,
		).toBe(false)
	})

	it('maps an order with its items, address and timeline', () => {
		const row = orderDetailRowSchema.parse(detailRow)
		if (!row) throw new Error('expected an order')
		const order = toOrderDetail(row, imageUrl)

		expect(order.address.recipientName).toBe('Ayesha Khan')
		expect(order.items[0]).toMatchObject({ optionValues: ['Black', '256 GB'], imageSources: null })
		expect(order.timeline.map((event) => event.status)).toEqual(['placed', 'shipped'])
		expect(order.deliveryFeeMinor).toBe(200_000)
	})

	it('accepts null for an order that is not the caller’s', () => {
		expect(orderDetailRowSchema.parse(null)).toBeNull()
	})

	it('rejects counts with a missing group', () => {
		expect(
			orderCountsRowSchema.safeParse({ processing: 1, on_the_way: 0, delivered: 2 }).success,
		).toBe(false)
	})
})

describe('parseStatusGroupParam', () => {
	it('accepts each status group', () => {
		for (const group of ['processing', 'on_the_way', 'delivered', 'cancelled'] as const) {
			expect(parseStatusGroupParam(group)).toBe(group)
		}
	})

	it('shows every order for a missing, unknown or repeated param', () => {
		expect(parseStatusGroupParam(undefined)).toBeNull()
		expect(parseStatusGroupParam('shipped')).toBeNull()
		expect(parseStatusGroupParam(['processing', 'delivered'])).toBeNull()
	})
})
