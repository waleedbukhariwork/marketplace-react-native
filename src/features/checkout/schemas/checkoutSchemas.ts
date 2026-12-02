import { z } from 'zod'

import {
	addressSnapshotRowSchema,
	toAddressSnapshot,
} from '@/features/addresses/schemas/addressSchemas'
import { toCart } from '@/features/cart/schemas/cartMapping'
import { cartRowSchema } from '@/features/cart/schemas/cartSchemas'
import type { ImageUrlBuilder } from '@/features/catalog/schemas/productMapping'
import { minorUnitsSchema } from '@/lib/schemas/minorUnits'

import type { CheckoutQuote, PlacedCheckout } from '../types'

const storeRefSchema = z.object({ id: z.uuid(), name: z.string().min(1) })
const warrantyTypeSchema = z.enum(['brand_official', 'seller', 'international', 'none'])

const packageRowSchema = z.object({
	store: storeRefSchema,
	variant_ids: z.array(z.uuid()).min(1),
	item_count: z.number().int().positive(),
	subtotal_minor: minorUnitsSchema,
	delivery_fee_minor: minorUnitsSchema,
	cod_amount_minor: minorUnitsSchema,
	min_date: z.iso.date().nullable(),
	max_date: z.iso.date().nullable(),
})

/** `checkout_quote`: null when the address is not the caller's or its city is not served. */
export const checkoutQuoteRowSchema = z
	.object({
		address: addressSnapshotRowSchema,
		cart: cartRowSchema,
		packages: z.array(packageRowSchema),
		payment: z.object({
			method: z.literal('cod'),
			cod_available: z.boolean(),
			open_cod_checkouts: z.number().int().nonnegative(),
			max_open_cod_checkouts: z.number().int().positive(),
			max_cod_total_minor: minorUnitsSchema,
		}),
		can_place: z.boolean(),
		blocker: z
			.enum([
				'empty_cart',
				'lines_need_attention',
				'address_not_deliverable',
				'cod_unavailable',
				'cod_open_limit',
				'cod_total_limit',
			])
			.nullable(),
	})
	.nullable()
export type CheckoutQuoteRow = NonNullable<z.infer<typeof checkoutQuoteRowSchema>>

export function toCheckoutQuote(row: CheckoutQuoteRow, imageUrl: ImageUrlBuilder): CheckoutQuote {
	return {
		address: toAddressSnapshot(row.address),
		cart: toCart(row.cart, imageUrl),
		packages: row.packages.map((pkg) => ({
			store: pkg.store,
			variantIds: pkg.variant_ids,
			itemCount: pkg.item_count,
			subtotalMinor: pkg.subtotal_minor,
			deliveryFeeMinor: pkg.delivery_fee_minor,
			codAmountMinor: pkg.cod_amount_minor,
			earliestDate: pkg.min_date,
			latestDate: pkg.max_date,
		})),
		payment: {
			codAvailable: row.payment.cod_available,
			openCodCheckouts: row.payment.open_cod_checkouts,
			maxOpenCodCheckouts: row.payment.max_open_cod_checkouts,
			maxCodTotalMinor: row.payment.max_cod_total_minor,
		},
		canPlace: row.can_place,
		blocker: row.blocker,
	}
}

const placedItemRowSchema = z.object({
	id: z.uuid(),
	product_id: z.uuid(),
	variant_id: z.uuid(),
	title: z.string().min(1),
	brand: z.string().nullable(),
	option_names: z.array(z.string()),
	option_values: z.array(z.string()),
	image_key: z.string().nullable(),
	warranty_type: warrantyTypeSchema,
	warranty_months: z.number().int().nonnegative(),
	unit_price_minor: minorUnitsSchema.positive(),
	quantity: z.number().int().positive(),
	line_total_minor: minorUnitsSchema.positive(),
})

const placedOrderRowSchema = z.object({
	id: z.uuid(),
	number: z.string().regex(/^EL-[0-9A-Z]{4}-[0-9A-Z]{4}$/),
	status: z.enum([
		'placed',
		'confirmed',
		'packed',
		'shipped',
		'out_for_delivery',
		'delivered',
		'cancelled',
		'delivery_failed',
		'returned',
	]),
	store: storeRefSchema,
	subtotal_minor: minorUnitsSchema.positive(),
	delivery_fee_minor: minorUnitsSchema,
	cod_amount_minor: minorUnitsSchema.positive(),
	min_date: z.iso.date(),
	max_date: z.iso.date(),
	items: z.array(placedItemRowSchema).min(1),
})

/** `place_order` and `get_checkout`; the latter is null for an unknown or someone else's id. */
export const placedCheckoutRowSchema = z.object({
	id: z.uuid(),
	placed_at: z.string().min(1),
	address: addressSnapshotRowSchema,
	subtotal_minor: minorUnitsSchema.positive(),
	delivery_fee_minor: minorUnitsSchema,
	total_minor: minorUnitsSchema.positive(),
	currency: z.literal('PKR'),
	payment_method: z.literal('cod'),
	orders: z.array(placedOrderRowSchema).min(1),
})
export type PlacedCheckoutRow = z.infer<typeof placedCheckoutRowSchema>

export function toPlacedCheckout(row: PlacedCheckoutRow): PlacedCheckout {
	return {
		id: row.id,
		placedAt: row.placed_at,
		address: toAddressSnapshot(row.address),
		subtotalMinor: row.subtotal_minor,
		deliveryFeeMinor: row.delivery_fee_minor,
		totalMinor: row.total_minor,
		currency: row.currency,
		orders: row.orders.map((order) => ({
			id: order.id,
			number: order.number,
			status: order.status,
			store: order.store,
			subtotalMinor: order.subtotal_minor,
			deliveryFeeMinor: order.delivery_fee_minor,
			codAmountMinor: order.cod_amount_minor,
			earliestDate: order.min_date,
			latestDate: order.max_date,
			items: order.items.map((item) => ({
				id: item.id,
				variantId: item.variant_id,
				title: item.title,
				brand: item.brand,
				optionValues: item.option_values,
				warranty: { type: item.warranty_type, months: item.warranty_months },
				unitPriceMinor: item.unit_price_minor,
				quantity: item.quantity,
				lineTotalMinor: item.line_total_minor,
			})),
		})),
	}
}
