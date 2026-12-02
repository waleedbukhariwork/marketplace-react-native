import { toProductCard, type ImageUrlBuilder } from '@/features/catalog/schemas/productMapping'

import type { CartRow } from './cartSchemas'
import type { Cart } from '../types'

/** The one mapping from a priced cart (`price_cart`) to the app type; shared with checkout. */
export function toCart(row: CartRow, imageUrl: ImageUrlBuilder): Cart {
	return {
		lines: row.lines.map((line) => ({
			variantId: line.variant_id,
			quantity: line.quantity,
			purchasableQuantity: line.purchasable_quantity,
			maxQuantity: line.max_quantity,
			status: line.status,
			unitPriceMinor: line.unit_price_minor,
			compareAtMinor: line.compare_at_minor,
			addedPriceMinor: line.added_price_minor,
			lineTotalMinor: line.line_total_minor,
			optionNames: line.option_names ?? [],
			optionValues: line.option_values ?? [],
			product: line.product ? toProductCard(line.product, imageUrl) : null,
			store: line.store,
		})),
		itemCount: row.item_count,
		subtotalMinor: row.subtotal_minor,
		currency: row.currency,
		delivery: row.delivery
			? {
					city: row.delivery.city,
					earliestDate: row.delivery.min_date,
					latestDate: row.delivery.max_date,
					chargedFeeMinor: row.delivery.charged_fee_minor,
					freeOverMinor: row.delivery.free_over_minor,
					codAvailable: row.delivery.cod_available,
				}
			: null,
		totalMinor: row.total_minor,
	}
}
