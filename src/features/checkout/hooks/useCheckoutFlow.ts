import { router } from 'expo-router'
import { useState } from 'react'

import { hrefs } from '@/config/routes'
import { useAddresses, useOnAddressCreated } from '@/features/addresses/hooks/useAddresses'
import { useGuestCartMergeState } from '@/features/cart/hooks/guestCartMerge'
import { useCartActions } from '@/features/cart/hooks/useCart'
import { copy } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { useSingleFlight } from '@/lib/query/useSingleFlight'

import { placeFailure, type PlaceFailure } from './placeFailure'
import { useCheckoutQuote, useOrderKey, usePlaceOrder, useUnconfirmedOrder } from './useCheckout'
import type { PlacedCheckout } from '../types'

/**
 * Checkout's state machine: the delivery address, the server's quote, and placing the order with
 * what can go wrong on the way. Every amount comes from the quote; placing sends the total the
 * buyer saw, and the server refuses if it moved.
 */
export function useCheckoutFlow() {
	const addresses = useAddresses()
	const merge = useGuestCartMergeState()
	const [chosenAddressId, setChosenAddressId] = useState<string | null>(null)
	// An address added from here ("Add new") is the one the buyer means to deliver to.
	useOnAddressCreated('checkout', setChosenAddressId)
	const [failure, setFailure] = useState<PlaceFailure | null>(null)
	const [updating, setUpdating] = useState(false)
	const runOnce = useSingleFlight()
	// One key for this visit (or the unconfirmed order's): every retry reuses it, so it is placed once.
	const idempotencyKey = useOrderKey()
	const unconfirmedOrder = useUnconfirmedOrder()
	const place = usePlaceOrder()
	const cartActions = useCartActions()

	// Addresses whose city is no longer served cannot be quoted.
	const usable = (addresses.data ?? []).filter((address) => address.city !== null)
	const address =
		usable.find((candidate) => candidate.id === chosenAddressId) ??
		usable.find((candidate) => candidate.isDefault) ??
		usable[0] ??
		null
	// Wait for the guest cart to join the account: quoting earlier would leave its lines out.
	const quote = useCheckoutQuote(address?.id ?? null, { enabled: !merge.pending && !merge.failed })
	const current = quote.data ?? null

	const openOrder = (checkout: PlacedCheckout) => router.replace(hrefs.orderPlaced(checkout.id))

	const placeOrder = () => {
		const attempted = current
		const total = attempted?.cart.totalMinor ?? null
		if (!attempted?.canPlace || total === null) return
		setFailure(null)
		runOnce(async () => {
			try {
				openOrder(
					await place.place({
						idempotencyKey,
						addressId: attempted.address.id,
						expectedTotalMinor: total,
					}),
				)
			} catch (error) {
				const next = placeFailure(error, attempted)
				setFailure(next)
				// A refusal means the server saw a different cart or total. Otherwise the cart may
				// already be ordered: keep the page as it was, so retrying stays possible.
				if (next.kind !== 'unconfirmed' && next.kind !== 'alreadyPlaced') void quote.refetch()
			}
		})
	}

	// The unconfirmed request went through (EL012, or the cart has emptied since): resending it
	// returns the order it placed.
	const request =
		failure?.kind === 'alreadyPlaced' ||
		(failure?.kind === 'unconfirmed' && current?.blocker === 'empty_cart')
			? unconfirmedOrder()
			: null
	const openPlacedOrder =
		request === null
			? undefined
			: () =>
					runOnce(async () => {
						try {
							openOrder(await place.place(request))
						} catch (error) {
							if (current) setFailure(placeFailure(error, current))
						}
					})

	const updateCart = (changes: { variantId: string; quantity: number }[]) =>
		runOnce(async () => {
			setUpdating(true)
			try {
				for (const { variantId, quantity } of changes) {
					await cartActions.setQuantity(variantId, quantity)
				}
				setFailure(null)
			} catch (error) {
				setFailure({ kind: 'refused', message: getErrorMessage(error) ?? copy.errors.generic })
			} finally {
				setUpdating(false)
			}
		})

	return {
		addresses,
		/** The address being quoted: the one chosen, else the default, else the first usable. */
		address,
		selectAddress: (addressId: string) => {
			setChosenAddressId(addressId)
			setFailure(null)
		},
		merge,
		quote,
		failure,
		/** The order is being sent (the place button's spinner). */
		placing: place.isPending,
		/** Lines are being changed from here (the update button's spinner). */
		updating,
		/** Something is on its way: quantity controls wait. */
		busy: place.isPending || updating || cartActions.isUpdating,
		/** The quote allows it and is current: nothing is refreshing or changing. */
		canPlace:
			current !== null &&
			current.canPlace &&
			!quote.isFetching &&
			!updating &&
			!cartActions.isUpdating,
		placeOrder,
		/** Opens the order an earlier attempt placed, when that is what the failure means. */
		openPlacedOrder,
		changeQuantity: (variantId: string, quantity: number) => updateCart([{ variantId, quantity }]),
		/**
		 * The buyer's confirmation for lines that cannot be ordered as they are: reduced lines take
		 * what can be bought, the rest are removed.
		 */
		updateOrder: () =>
			updateCart(
				(current?.cart.lines ?? [])
					.filter((line) => line.status !== 'ok')
					.map((line) => ({
						variantId: line.variantId,
						quantity: line.status === 'quantity_reduced' ? line.purchasableQuantity : 0,
					})),
			),
	}
}
