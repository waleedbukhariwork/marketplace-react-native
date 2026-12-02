import { copy, formatMessage, formatMoney } from '@/i18n'

import type { WishlistItem } from '../types'

/** "Price dropped Rs 5,000 since you saved it", or null when it has not dropped. */
export function priceDropText(item: WishlistItem): string | null {
	const { product, savedPriceMinor } = item
	if (!product || product.price.amountMinor >= savedPriceMinor) return null
	return formatMessage(copy.wishlist.priceDropped, {
		amount: formatMoney(savedPriceMinor - product.price.amountMinor, product.price.currency),
	})
}
