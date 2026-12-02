import type { CityRef, ProductCard } from '@/features/catalog/types'
import type { CurrencyCode } from '@/i18n'

/**
 * - `ok`: purchasable as asked
 * - `quantity_reduced`: more than may be bought; `purchasableQuantity` is what counts
 * - `out_of_stock`, `unavailable` (no longer sold): not counted in the total
 */
export type CartLineStatus = 'ok' | 'quantity_reduced' | 'out_of_stock' | 'unavailable'

export interface CartLine {
	variantId: string
	quantity: number
	purchasableQuantity: number
	maxQuantity: number | null
	status: CartLineStatus
	unitPriceMinor: number | null
	compareAtMinor: number | null
	/** Price when first added (signed-in carts only), for "price changed" notices. */
	addedPriceMinor: number | null
	lineTotalMinor: number
	optionNames: string[]
	optionValues: string[]
	/** Null once the product is no longer sold. */
	product: ProductCard | null
	store: { id: string; name: string } | null
}

export interface CartDelivery {
	city: CityRef
	earliestDate: string
	latestDate: string
	/** What this cart pays: 0 once the subtotal reaches the free-delivery threshold. */
	chargedFeeMinor: number
	freeOverMinor: number | null
	codAvailable: boolean
}

/** Every amount is computed by the server; the app only displays it. */
export interface Cart {
	lines: CartLine[]
	itemCount: number
	subtotalMinor: number
	currency: CurrencyCode
	/** Null until a delivery city is chosen (or for an empty cart). */
	delivery: CartDelivery | null
	totalMinor: number | null
}

/** A guest's line, kept on the device: ids and quantities only, never prices. */
export interface GuestCartLine {
	variantId: string
	quantity: number
}
