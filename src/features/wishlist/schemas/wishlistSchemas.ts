import { z } from 'zod'

import { productCardRowSchema } from '@/features/catalog/schemas/catalogSchemas'
import { minorUnitsSchema } from '@/lib/schemas/minorUnits'

export const wishlistItemRowSchema = z.object({
	product_id: z.uuid(),
	saved_at: z.string().min(1),
	saved_price_minor: minorUnitsSchema.positive(),
	product: productCardRowSchema.nullable(),
})
export type WishlistItemRow = z.infer<typeof wishlistItemRowSchema>
