import { z } from 'zod'

import { appConfig } from '@/config/app'
import { productCardRowSchema } from '@/features/catalog/schemas/catalogSchemas'
import { minorUnitsSchema } from '@/lib/schemas/minorUnits'

const quantitySchema = z.number().int().min(0).max(appConfig.cart.maxQuantity)

const cartLineRowSchema = z.object({
	variant_id: z.uuid(),
	quantity: quantitySchema.min(1),
	purchasable_quantity: quantitySchema,
	max_quantity: quantitySchema.nullable(),
	status: z.enum(['ok', 'quantity_reduced', 'out_of_stock', 'unavailable']),
	unit_price_minor: minorUnitsSchema.positive().nullable(),
	compare_at_minor: minorUnitsSchema.positive().nullable(),
	added_price_minor: minorUnitsSchema.positive().nullable(),
	line_total_minor: minorUnitsSchema,
	option_names: z.array(z.string().min(1)).nullable(),
	option_values: z.array(z.string().min(1)).nullable(),
	product: productCardRowSchema.nullable(),
	store: z.object({ id: z.uuid(), name: z.string().min(1) }).nullable(),
})
export type CartLineRow = z.infer<typeof cartLineRowSchema>

export const cartRowSchema = z.object({
	lines: z.array(cartLineRowSchema).max(appConfig.cart.maxLines),
	item_count: z.number().int().nonnegative(),
	subtotal_minor: minorUnitsSchema,
	currency: z.literal('PKR'),
	delivery: z
		.object({
			city: z.object({ id: z.uuid(), name: z.string().min(1), province: z.string().min(1) }),
			min_date: z.iso.date(),
			max_date: z.iso.date(),
			charged_fee_minor: minorUnitsSchema,
			free_over_minor: minorUnitsSchema.positive().nullable(),
			cod_available: z.boolean(),
		})
		.nullable(),
	total_minor: minorUnitsSchema.nullable(),
})
export type CartRow = z.infer<typeof cartRowSchema>

/** The device-held guest cart: untrusted on read, so invalid lines are dropped. */
export const guestCartSchema = z.array(z.unknown()).transform((items) =>
	items
		.flatMap((item) => {
			const line = z
				.object({ variantId: z.uuid(), quantity: quantitySchema.min(1) })
				.safeParse(item)
			return line.success ? [line.data] : []
		})
		.filter(
			(line, index, all) => all.findIndex((other) => other.variantId === line.variantId) === index,
		)
		.slice(0, appConfig.cart.maxLines),
)
