import type { AddressSnapshot } from '@/features/addresses/types'
import type { Cart } from '@/features/cart/types'
import type { CurrencyCode } from '@/i18n'

/** Why an order cannot be placed yet (from `checkout_quote`). */
export type CheckoutBlocker =
	'empty_cart' | 'lines_need_attention' | 'cod_unavailable' | 'cod_open_limit' | 'cod_total_limit'

/** One seller's share of the order: it ships, and is paid for, separately. */
export interface CheckoutPackage {
	store: { id: string; name: string }
	subtotalMinor: number
	/** The checkout's delivery fee is collected with the first package; the others carry 0. */
	deliveryFeeMinor: number
	earliestDate: string | null
	latestDate: string | null
}

/** Everything checkout shows, computed by the server for one address. */
export interface CheckoutQuote {
	address: AddressSnapshot
	cart: Cart
	packages: CheckoutPackage[]
	payment: {
		openCodCheckouts: number
		maxCodTotalMinor: number
	}
	canPlace: boolean
	blocker: CheckoutBlocker | null
}

/** A line as it was ordered (a snapshot: later listing changes never alter it). */
export interface PlacedItem {
	id: string
	title: string
	optionValues: string[]
	unitPriceMinor: number
	quantity: number
	lineTotalMinor: number
}

export interface PlacedOrder {
	id: string
	number: string
	store: { id: string; name: string }
	subtotalMinor: number
	deliveryFeeMinor: number
	/** Cash the courier collects for this package. */
	codAmountMinor: number
	earliestDate: string
	latestDate: string
	items: PlacedItem[]
}

export interface PlacedCheckout {
	id: string
	address: AddressSnapshot
	subtotalMinor: number
	deliveryFeeMinor: number
	totalMinor: number
	currency: CurrencyCode
	orders: PlacedOrder[]
}

export interface PlaceOrderRequest {
	/** One per checkout attempt, reused for every retry, so a retry never places a second order. */
	idempotencyKey: string
	addressId: string
	/** The total the buyer confirmed; the server refuses (EL001) if it no longer matches. */
	expectedTotalMinor: number
}
