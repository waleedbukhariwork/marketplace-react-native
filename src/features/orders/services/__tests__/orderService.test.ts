import { INVALID_RESPONSE_CODE } from '@/lib/errors'
import type { PageCursor } from '@/lib/query/page'
import { supabase } from '@/test-utils/supabaseMock'

import { getLatestActiveOrder, getOrder, getOrderCounts, listOrders } from '../orderService'

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))

const row = {
	id: '4f5a6b7c-8d9e-4f0a-9b1c-2d3e4f5a6b7c',
	number: 'EL-7K2M-QX9D',
	status: 'delivered',
	status_group: 'delivered',
	store: { id: '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d', name: 'Tech Hub' },
	placed_on: '2026-12-01',
	cod_amount_minor: 6_199_900,
	currency: 'PKR',
	item_count: 1,
	min_date: '2026-12-03',
	max_date: '2026-12-05',
	first_item: { title: 'Redmi Note 14', image_key: null },
}

function mockRpc(response: { data: unknown; error: unknown }) {
	supabase.rpc.mockReturnValue({ abortSignal: () => Promise.resolve(response) })
}

const signal = new AbortController().signal

afterEach(() => jest.clearAllMocks())

describe('orderService', () => {
	it('asks for one group from the cursor and maps the page', async () => {
		mockRpc({ data: { items: [row], next_cursor: null }, error: null })
		const page = await listOrders('delivered', {
			cursor: 'next' as PageCursor,
			limit: 20,
			signal,
		})

		expect(supabase.rpc).toHaveBeenCalledWith('list_orders', {
			p_status_group: 'delivered',
			p_cursor: 'next',
			p_limit: 20,
		})
		expect(page).toEqual({
			items: [
				expect.objectContaining({
					id: row.id,
					storeName: 'Tech Hub',
					firstItem: { title: 'Redmi Note 14', imageSources: null },
				}),
			],
			nextCursor: null,
		})
	})

	it('leaves the group out to list every order', async () => {
		mockRpc({ data: { items: [], next_cursor: null }, error: null })
		await listOrders(null, { cursor: null, limit: 20, signal })
		expect(supabase.rpc).toHaveBeenCalledWith('list_orders', {
			p_status_group: undefined,
			p_cursor: undefined,
			p_limit: 20,
		})
	})

	it('returns null for an order that is not the caller’s', async () => {
		mockRpc({ data: null, error: null })
		await expect(getOrder(row.id, signal)).resolves.toBeNull()
		expect(supabase.rpc).toHaveBeenCalledWith('get_order', { p_order_id: row.id })
	})

	it('fails with one typed error when the server sends an unexpected shape', async () => {
		mockRpc({ data: { processing: 'many' }, error: null })
		await expect(getOrderCounts(signal)).rejects.toMatchObject({ code: INVALID_RESPONSE_CODE })
	})

	it('finds the newest order still in progress, preferring one on its way on the same day', async () => {
		const page = (overrides: Partial<typeof row>) => ({
			data: { items: [{ ...row, ...overrides }], next_cursor: null },
			error: null,
		})
		const onTheWay = {
			id: '6b7c8d9e-0f1a-4b2c-9d3e-4f5a6b7c8d9e',
			status: 'shipped',
			status_group: 'on_the_way',
		}
		const processing = { status: 'packed', status_group: 'processing' }
		supabase.rpc.mockImplementation((_name: string, args: { p_status_group: string }) => ({
			abortSignal: () =>
				Promise.resolve(
					args.p_status_group === 'on_the_way'
						? page({ ...onTheWay, placed_on: '2026-12-01' })
						: page({ ...processing, placed_on: '2026-12-01' }),
				),
		}))

		await expect(getLatestActiveOrder(signal)).resolves.toMatchObject({ id: onTheWay.id })
		expect(supabase.rpc).toHaveBeenCalledWith('list_orders', {
			p_status_group: 'processing',
			p_cursor: undefined,
			p_limit: 1,
		})
	})

	it('picks the later day across groups, and null when nothing is in progress', async () => {
		supabase.rpc.mockImplementation((_name: string, args: { p_status_group: string }) => ({
			abortSignal: () =>
				Promise.resolve({
					data: {
						items:
							args.p_status_group === 'processing'
								? [
										{
											...row,
											status: 'placed',
											status_group: 'processing',
											placed_on: '2026-12-02',
										},
									]
								: [
										{
											...row,
											id: '6b7c8d9e-0f1a-4b2c-9d3e-4f5a6b7c8d9e',
											status: 'shipped',
											status_group: 'on_the_way',
										},
									],
						next_cursor: null,
					},
					error: null,
				}),
		}))
		await expect(getLatestActiveOrder(signal)).resolves.toMatchObject({ id: row.id })

		mockRpc({ data: { items: [], next_cursor: null }, error: null })
		await expect(getLatestActiveOrder(signal)).resolves.toBeNull()
	})
})
