import type { BadgeTone } from '@/components/ui'
import {
	copy,
	formatDateRange,
	formatInteger,
	formatMessage,
	formatMoney,
	formatShortDate,
} from '@/i18n'

import type { OrderStatus, OrderStatusGroup, OrderSummary } from '../types'

const t = copy.orders

const GROUP_TONE: Record<OrderStatusGroup, BadgeTone> = {
	processing: 'neutral',
	on_the_way: 'primary',
	delivered: 'success',
	cancelled: 'danger',
}

export const statusLabel = (status: OrderStatus): string => t.statuses[status]

export const groupLabel = (group: OrderStatusGroup): string => t.groups[group]

export const statusTone = (group: OrderStatusGroup): BadgeTone => GROUP_TONE[group]

export const itemCountText = (count: number): string =>
	count === 1 ? t.itemCountOne : formatMessage(t.itemCount, { count: formatInteger(count) })

export const placedText = (placedOn: string): string =>
	formatMessage(t.placedOn, { date: formatShortDate(placedOn) })

type DatedOrder = Pick<OrderSummary, 'statusGroup' | 'earliestDate' | 'latestDate' | 'placedOn'>

/** The arrival window while the order is still coming; null once it arrived or stopped. */
export function arrivalText(order: Omit<DatedOrder, 'placedOn'>): string | null {
	return order.statusGroup === 'processing' || order.statusGroup === 'on_the_way'
		? formatMessage(t.arrives, { dates: formatDateRange(order.earliestDate, order.latestDate) })
		: null
}

export function orderDateText(order: DatedOrder): string {
	return arrivalText(order) ?? placedText(order.placedOn)
}

export function orderRowLabel(order: OrderSummary): string {
	return formatMessage(t.rowLabel, {
		number: order.number,
		store: order.storeName,
		status: statusLabel(order.status),
		items: itemCountText(order.itemCount),
		total: formatMoney(order.totalMinor, order.currency),
		date: orderDateText(order),
	})
}
