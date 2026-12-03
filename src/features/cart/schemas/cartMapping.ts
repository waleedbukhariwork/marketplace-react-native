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
			optionValues: line.option_values ?? [],
			product: line.product ? toProductCard(line.product, imageUrl) : null,
			store: line.store,
		})),
		itemCount: row.item_count,
		subtotalMinor: row.subtotal_minor,
		currency: row.currency,
		delivery: row.delivery
			? {
					chargedFeeMinor: row.delivery.charged_fee_minor,
					freeOverMinor: row.delivery.free_over_minor,
				}
			: null,
		totalMinor: row.total_minor,
	}
}
