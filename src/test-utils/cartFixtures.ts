import type { Cart, CartLine } from '@/features/cart/types'

/** A purchasable line of 2 at Rs 1,000 each; override what a test is about. */
export function cartLine(variantId: string, overrides: Partial<CartLine> = {}): CartLine {
	return {
		variantId,
		quantity: 2,
		purchasableQuantity: 2,
		maxQuantity: 5,
		status: 'ok',
		unitPriceMinor: 100000,
		compareAtMinor: null,
		addedPriceMinor: 100000,
		lineTotalMinor: 200000,
		optionValues: [],
		product: null,
		store: null,
		...overrides,
	}
}

/** A priced cart whose count and subtotal add up from its lines, with no delivery city yet. */
export function cartOf(lines: CartLine[], overrides: Partial<Cart> = {}): Cart {
	return {
		lines,
		itemCount: lines.reduce((total, line) => total + line.quantity, 0),
		subtotalMinor: lines.reduce((total, line) => total + line.lineTotalMinor, 0),
		currency: 'PKR',
		delivery: null,
		totalMinor: null,
		...overrides,
	}
}
