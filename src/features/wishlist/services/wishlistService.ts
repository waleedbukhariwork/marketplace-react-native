import { toProductCard } from '@/features/catalog/schemas/productMapping'
import { pageSchema, type Page, type PageRequest } from '@/lib/query/page'
import { supabase } from '@/lib/supabase/client'
import { throwIfError, unwrap, unwrapAs } from '@/lib/supabase/result'
import { productImageUrl } from '@/lib/supabase/storage'

import { wishlistItemRowSchema } from '../schemas/wishlistSchemas'
import type { WishlistItem } from '../types'

const wishlistPageSchema = pageSchema(wishlistItemRowSchema)

/** Ids of every saved product (at most 200), for the hearts across the shop. RLS: own rows. */
export async function listWishlistIds(signal: AbortSignal): Promise<string[]> {
	const rows = unwrap(
		await supabase.from('wishlist_items').select('product_id').abortSignal(signal),
	)
	return (rows ?? []).map((row) => row.product_id)
}

export async function listWishlist({
	cursor,
	limit,
	signal,
}: PageRequest): Promise<Page<WishlistItem>> {
	const page = unwrapAs(
		await supabase
			.rpc('list_wishlist', { p_cursor: cursor ?? undefined, p_limit: limit })
			.abortSignal(signal),
		wishlistPageSchema,
	)
	return {
		items: page.items.map((row) => ({
			productId: row.product_id,
			savedAt: row.saved_at,
			savedPriceMinor: row.saved_price_minor,
			product: row.product ? toProductCard(row.product, productImageUrl) : null,
		})),
		nextCursor: page.nextCursor,
	}
}

/** Idempotent: saving a saved product changes nothing. Owner and price are set by the server. */
export async function saveToWishlist(productId: string): Promise<void> {
	const { error } = await supabase.from('wishlist_items').insert({ product_id: productId })
	throwIfError(error)
}

export async function removeFromWishlist(productId: string): Promise<void> {
	const { error } = await supabase.from('wishlist_items').delete().eq('product_id', productId)
	throwIfError(error)
}
