import type { AddressSnapshot } from '@/features/addresses/types'
import type { ImageSource } from '@/features/catalog/types'
import type { CurrencyCode } from '@/i18n'
import type { Database } from '@/lib/supabase/database.types'

export type OrderStatus = Database['public']['Enums']['order_status']

/** How buyers filter orders; the server maps each status to one group. */
export type OrderStatusGroup = 'processing' | 'on_the_way' | 'delivered' | 'cancelled'

/** One row of the order history. Everything is a snapshot taken when the order was placed. */
export interface OrderSummary {
	id: string
	number: string
	status: OrderStatus
	statusGroup: OrderStatusGroup
	storeName: string
	/** Calendar day in Pakistan, `YYYY-MM-DD`. */
	placedOn: string
	/** Cash the courier collects: items plus this package's share of the delivery fee. */
	totalMinor: number
	currency: CurrencyCode
	itemCount: number
	earliestDate: string
	latestDate: string
	/** The order's largest line, to recognise it by. */
	firstItem: { title: string; imageSources: ImageSource[] | null } | null
}

export interface OrderItem {
	id: string
	title: string
	optionValues: string[]
	imageSources: ImageSource[] | null
	unitPriceMinor: number
	quantity: number
	lineTotalMinor: number
}

export interface OrderEvent {
	status: OrderStatus
	on: string
}

export interface OrderDetail {
	id: string
	number: string
	status: OrderStatus
	statusGroup: OrderStatusGroup
	storeName: string
	placedOn: string
	address: AddressSnapshot
	subtotalMinor: number
	deliveryFeeMinor: number
	totalMinor: number
	currency: CurrencyCode
	earliestDate: string
	latestDate: string
	items: OrderItem[]
	/** Oldest first. */
	timeline: OrderEvent[]
}

export type OrderCounts = Record<OrderStatusGroup, number>
