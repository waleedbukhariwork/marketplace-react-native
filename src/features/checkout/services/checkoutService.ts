import { supabase } from '@/lib/supabase/client'
import { unwrapAs } from '@/lib/supabase/result'
import { productImageUrl } from '@/lib/supabase/storage'

import {
	checkoutQuoteRowSchema,
	placedCheckoutRowSchema,
	toCheckoutQuote,
	toPlacedCheckout,
} from '../schemas/checkoutSchemas'
import type { CheckoutQuote, PlaceOrderRequest, PlacedCheckout } from '../types'

/** Null when the address is not the caller's or its city is no longer served. */
export async function getCheckoutQuote(
	addressId: string,
	signal: AbortSignal,
): Promise<CheckoutQuote | null> {
	const row = unwrapAs(
		await supabase.rpc('checkout_quote', { p_address_id: addressId }).abortSignal(signal),
		checkoutQuoteRowSchema,
	)
	return row ? toCheckoutQuote(row, productImageUrl) : null
}

/**
 * Places the order. Domain refusals arrive as AppErrors with codes EL001–EL005, EL008 and EL011;
 * line errors carry the variant id in `subjectId`. Never retried automatically: the caller
 * retries with the same idempotency key.
 */
export async function placeOrder(request: PlaceOrderRequest): Promise<PlacedCheckout> {
	return toPlacedCheckout(
		unwrapAs(
			await supabase.rpc('place_order', {
				p_idempotency_key: request.idempotencyKey,
				p_address_id: request.addressId,
				p_expected_total_minor: request.expectedTotalMinor,
			}),
			placedCheckoutRowSchema,
		),
	)
}

/** Null for an unknown id or another buyer's checkout (RLS). */
export async function getPlacedCheckout(
	checkoutId: string,
	signal: AbortSignal,
): Promise<PlacedCheckout | null> {
	const row = unwrapAs(
		await supabase.rpc('get_checkout', { p_checkout_id: checkoutId }).abortSignal(signal),
		placedCheckoutRowSchema.nullable(),
	)
	return row ? toPlacedCheckout(row) : null
}
