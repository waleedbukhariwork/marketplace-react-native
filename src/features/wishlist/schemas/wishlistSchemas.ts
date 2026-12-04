import { z } from 'zod'

import { productCardRowSchema } from '@/features/catalog/schemas/catalogSchemas'
import { toProductCard, type ImageUrlBuilder } from '@/features/catalog/schemas/productMapping'
import { minorUnitsSchema } from '@/lib/schemas/minorUnits'

import type { WishlistItem } from '../types'

export const wishlistItemRowSchema = z.object({
	product_id: z.uuid(),
	saved_at: z.string().min(1),
	saved_price_minor: minorUnitsSchema.positive(),
	product: productCardRowSchema.nullable(),
	single_variant_id: z.uuid().nullable(),
})

export function toWishlistItem(
	row: z.infer<typeof wishlistItemRowSchema>,
	imageUrl: ImageUrlBuilder,
): WishlistItem {
	return {
		productId: row.product_id,
		savedAt: row.saved_at,
		savedPriceMinor: row.saved_price_minor,
		product: row.product ? toProductCard(row.product, imageUrl) : null,
		singleVariantId: row.single_variant_id,
	}
}
