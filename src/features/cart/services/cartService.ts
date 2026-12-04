import { supabase } from '@/lib/supabase/client'
import { unwrapAs } from '@/lib/supabase/result'
import { productImageUrl } from '@/lib/supabase/storage'

import { toCart } from '../schemas/cartMapping'
import { cartRowSchema, type CartRow } from '../schemas/cartSchemas'
import type { Cart } from '../types'

const priced = (row: CartRow): Cart => toCart(row, productImageUrl)

export async function getCart(cityId: string | null, signal: AbortSignal): Promise<Cart> {
	const row = unwrapAs(
		await supabase.rpc('get_cart', { p_city_id: cityId ?? undefined }).abortSignal(signal),
		cartRowSchema,
	)
	return priced(row)
}

/** Adds to a line (creating it); the server caps the quantity. Returns the priced cart. */
export async function addToCart(
	variantId: string,
	quantity: number,
	cityId: string | null,
): Promise<Cart> {
	return priced(
		unwrapAs(
			await supabase.rpc('cart_add', {
				p_variant_id: variantId,
				p_quantity: quantity,
				p_city_id: cityId ?? undefined,
			}),
			cartRowSchema,
		),
	)
}

/** 0 removes the line. Returns the priced cart. */
export async function setCartQuantity(
	variantId: string,
	quantity: number,
	cityId: string | null,
): Promise<Cart> {
	return priced(
		unwrapAs(
			await supabase.rpc('cart_set_quantity', {
				p_variant_id: variantId,
				p_quantity: quantity,
				p_city_id: cityId ?? undefined,
			}),
			cartRowSchema,
		),
	)
}
