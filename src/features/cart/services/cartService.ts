import { supabase } from '@/lib/supabase/client'
import { unwrapAs } from '@/lib/supabase/result'
import { productImageUrl } from '@/lib/supabase/storage'

import { toCart as toCartWith } from '../schemas/cartMapping'
import { cartRowSchema, type CartRow } from '../schemas/cartSchemas'
import type { Cart, GuestCartLine } from '../types'

const toCart = (row: CartRow): Cart => toCartWith(row, productImageUrl)

const toLinesParam = (lines: readonly GuestCartLine[]) =>
	lines.map((line) => ({ variant_id: line.variantId, quantity: line.quantity }))

/** A guest's device cart, priced by the server (prices, limits, delivery). */
export async function quoteCart(
	lines: readonly GuestCartLine[],
	cityId: string | null,
	signal: AbortSignal,
): Promise<Cart> {
	const row = unwrapAs(
		await supabase
			.rpc('quote_cart', { p_lines: toLinesParam(lines), p_city_id: cityId ?? undefined })
			.abortSignal(signal),
		cartRowSchema,
	)
	return toCart(row)
}

export async function getCart(cityId: string | null, signal: AbortSignal): Promise<Cart> {
	const row = unwrapAs(
		await supabase.rpc('get_cart', { p_city_id: cityId ?? undefined }).abortSignal(signal),
		cartRowSchema,
	)
	return toCart(row)
}

/** Adds to a line (creating it); the server caps the quantity. Returns the priced cart. */
export async function addToCart(
	variantId: string,
	quantity: number,
	cityId: string | null,
): Promise<Cart> {
	return toCart(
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
	return toCart(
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

/** Moves a guest's lines into the account; safe to repeat. Returns the priced cart. */
export async function mergeCart(
	lines: readonly GuestCartLine[],
	cityId: string | null,
): Promise<Cart> {
	return toCart(
		unwrapAs(
			await supabase.rpc('merge_cart', {
				p_lines: toLinesParam(lines),
				p_city_id: cityId ?? undefined,
			}),
			cartRowSchema,
		),
	)
}
