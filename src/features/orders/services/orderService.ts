import type { Page, PageRequest } from '@/lib/query/page'
import { supabase } from '@/lib/supabase/client'
import { unwrapAs } from '@/lib/supabase/result'
import { productImageUrl } from '@/lib/supabase/storage'

import {
	orderCountsRowSchema,
	orderDetailRowSchema,
	orderPageSchema,
	toOrderDetail,
	toOrderSummary,
} from '../schemas/orderSchemas'
import type { OrderCounts, OrderDetail, OrderStatusGroup, OrderSummary } from '../types'

/** The caller's orders, newest first; `group` null lists every order. */
export async function listOrders(
	group: OrderStatusGroup | null,
	{ cursor, limit, signal }: PageRequest,
): Promise<Page<OrderSummary>> {
	const page = unwrapAs(
		await supabase
			.rpc('list_orders', {
				p_status_group: group ?? undefined,
				p_cursor: cursor ?? undefined,
				p_limit: limit,
			})
			.abortSignal(signal),
		orderPageSchema,
	)
	return {
		items: page.items.map((row) => toOrderSummary(row, productImageUrl)),
		nextCursor: page.nextCursor,
	}
}

/** Null for an unknown id or another buyer's order. */
export async function getOrder(orderId: string, signal: AbortSignal): Promise<OrderDetail | null> {
	const row = unwrapAs(
		await supabase.rpc('get_order', { p_order_id: orderId }).abortSignal(signal),
		orderDetailRowSchema,
	)
	return row ? toOrderDetail(row, productImageUrl) : null
}

export async function getOrderCounts(signal: AbortSignal): Promise<OrderCounts> {
	return unwrapAs(await supabase.rpc('order_counts').abortSignal(signal), orderCountsRowSchema)
}

/** The newest order still being prepared or on its way; null when there is none. */
export async function getLatestActiveOrder(signal: AbortSignal): Promise<OrderSummary | null> {
	const [onTheWay, processing] = await Promise.all(
		(['on_the_way', 'processing'] as const).map((group) =>
			listOrders(group, { cursor: null, limit: 1, signal }),
		),
	)
	const newest = [onTheWay?.items[0], processing?.items[0]].filter((order) => order !== undefined)
	// `placedOn` is a day: on a tie, the order already on its way wins.
	return newest.reduce<OrderSummary | null>(
		(latest, order) => (latest === null || order.placedOn > latest.placedOn ? order : latest),
		null,
	)
}
