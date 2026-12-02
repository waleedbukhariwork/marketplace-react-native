import type { ProductCard } from '@/features/catalog/types'

export interface WishlistItem {
	productId: string
	savedAt: string
	/** The price when the buyer saved it (server-set), for "price dropped" notices. */
	savedPriceMinor: number
	/** Null once the product is no longer listed: still shown, so the buyer can remove it. */
	product: ProductCard | null
}
