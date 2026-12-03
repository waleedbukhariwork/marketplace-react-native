import { z } from 'zod'

import {
	addressSnapshotRowSchema,
	toAddressSnapshot,
} from '@/features/addresses/schemas/addressSchemas'
import { storeRefRowSchema } from '@/features/catalog/schemas/catalogSchemas'
import { imageSources, type ImageUrlBuilder } from '@/features/catalog/schemas/productMapping'
import { pageSchema } from '@/lib/query/page'
import { minorUnitsSchema } from '@/lib/schemas/minorUnits'
import { Constants } from '@/lib/supabase/database.types'

import type { OrderCounts, OrderDetail, OrderStatusGroup, OrderSummary, OrderItem } from '../types'

export const ORDER_STATUS_GROUPS = [
	'processing',
	'on_the_way',
	'delivered',
	'cancelled',
] as const satisfies readonly OrderStatusGroup[]

const orderStatusSchema = z.enum(Constants.public.Enums.order_status)
const statusGroupSchema = z.enum(ORDER_STATUS_GROUPS)
const isoDateSchema = z.iso.date()

/** The `status` route param of the order history; anything else shows every order. */
export function parseStatusGroupParam(value: unknown): OrderStatusGroup | null {
	const parsed = statusGroupSchema.safeParse(value)
	return parsed.success ? parsed.data : null
}

// Snapshots keep only the storage key, so thumbnails are drawn square.
const SNAPSHOT_ASPECT_RATIO = 1
const snapshotSources = (key: string | null, imageUrl: ImageUrlBuilder) =>
	key === null ? null : imageSources(key, SNAPSHOT_ASPECT_RATIO, imageUrl)

const orderFieldsRowSchema = {
	id: z.uuid(),
	number: z.string().regex(/^EL-[0-9A-Z]{4}-[0-9A-Z]{4}$/),
	status: orderStatusSchema,
	status_group: statusGroupSchema,
	store: storeRefRowSchema,
	placed_on: isoDateSchema,
	cod_amount_minor: minorUnitsSchema.positive(),
	currency: z.literal('PKR'),
	min_date: isoDateSchema,
	max_date: isoDateSchema,
}

export const orderSummaryRowSchema = z.object({
	...orderFieldsRowSchema,
	item_count: z.number().int().positive(),
	first_item: z.object({ title: z.string().min(1), image_key: z.string().nullable() }).nullable(),
})
export type OrderSummaryRow = z.infer<typeof orderSummaryRowSchema>

export const orderPageSchema = pageSchema(orderSummaryRowSchema)

export function toOrderSummary(row: OrderSummaryRow, imageUrl: ImageUrlBuilder): OrderSummary {
	return {
		id: row.id,
		number: row.number,
		status: row.status,
		statusGroup: row.status_group,
		storeName: row.store.name,
		placedOn: row.placed_on,
		totalMinor: row.cod_amount_minor,
		currency: row.currency,
		itemCount: row.item_count,
		earliestDate: row.min_date,
		latestDate: row.max_date,
		firstItem: row.first_item
			? {
					title: row.first_item.title,
					imageSources: snapshotSources(row.first_item.image_key, imageUrl),
				}
			: null,
	}
}

const orderItemRowSchema = z.object({
	id: z.uuid(),
	title: z.string().min(1),
	option_values: z.array(z.string()),
	image_key: z.string().nullable(),
	unit_price_minor: minorUnitsSchema.positive(),
	quantity: z.number().int().positive(),
	line_total_minor: minorUnitsSchema.positive(),
})

/** `get_order`: null for an unknown id or another buyer's order. */
export const orderDetailRowSchema = z
	.object({
		...orderFieldsRowSchema,
		address: addressSnapshotRowSchema,
		subtotal_minor: minorUnitsSchema.positive(),
		delivery_fee_minor: minorUnitsSchema,
		payment_method: z.literal('cod'),
		items: z.array(orderItemRowSchema).min(1),
		timeline: z.array(z.object({ status: orderStatusSchema, on: isoDateSchema })),
	})
	.nullable()
export type OrderDetailRow = NonNullable<z.infer<typeof orderDetailRowSchema>>

function toOrderItem(
	row: z.infer<typeof orderItemRowSchema>,
	imageUrl: ImageUrlBuilder,
): OrderItem {
	return {
		id: row.id,
		title: row.title,
		optionValues: row.option_values,
		imageSources: snapshotSources(row.image_key, imageUrl),
		unitPriceMinor: row.unit_price_minor,
		quantity: row.quantity,
		lineTotalMinor: row.line_total_minor,
	}
}

export function toOrderDetail(row: OrderDetailRow, imageUrl: ImageUrlBuilder): OrderDetail {
	return {
		id: row.id,
		number: row.number,
		status: row.status,
		statusGroup: row.status_group,
		storeName: row.store.name,
		placedOn: row.placed_on,
		address: toAddressSnapshot(row.address),
		subtotalMinor: row.subtotal_minor,
		deliveryFeeMinor: row.delivery_fee_minor,
		totalMinor: row.cod_amount_minor,
		currency: row.currency,
		earliestDate: row.min_date,
		latestDate: row.max_date,
		items: row.items.map((item) => toOrderItem(item, imageUrl)),
		timeline: row.timeline,
	}
}

const countSchema = z.number().int().nonnegative()

export const orderCountsRowSchema = z.object({
	processing: countSchema,
	on_the_way: countSchema,
	delivered: countSchema,
	cancelled: countSchema,
}) satisfies z.ZodType<OrderCounts>
