import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { appConfig } from '@/config/app'
import { useCustomerId } from '@/features/auth/hooks/useCustomerId'
import { useIsCurrentCustomer } from '@/features/auth/hooks/useIsCurrentCustomer'
import { copy } from '@/i18n'
import { AppError, toAppError } from '@/lib/errors'
import { queryKeys } from '@/lib/query/queryKeys'
import { useIdempotencyKey } from '@/lib/query/useIdempotencyKey'
import { useRefetchOnFocus } from '@/lib/query/useRefetchOnFocus'

import { getCheckoutQuote, getPlacedCheckout, placeOrder } from '../services/checkoutService'
import type { PlaceOrderRequest, PlacedCheckout } from '../types'
import {
	forgetUnconfirmedOrder,
	getUnconfirmedOrder,
	isOutcomeUnknown,
	rememberUnconfirmedOrder,
} from './unconfirmedOrder'

/**
 * The server's quote for the account cart delivered to `addressId`: always revalidated, on
 * mount and on focus. `enabled: false` holds it back (e.g. while a guest cart is merging).
 */
export function useCheckoutQuote(addressId: string | null, { enabled = true } = {}) {
	const userId = useCustomerId()
	const active = enabled && userId !== null && addressId !== null
	const queryKey = queryKeys.checkout.quote(userId ?? '', addressId ?? '')
	useRefetchOnFocus(queryKey, { enabled: active })
	return useQuery({
		queryKey,
		queryFn: ({ signal }) => (addressId === null ? null : getCheckoutQuote(addressId, signal)),
		staleTime: appConfig.checkout.quoteStaleTimeMs,
		enabled: active,
	})
}

/** An order request with the account that sent it: the outcome belongs to that account only. */
interface PlaceOrderVariables extends PlaceOrderRequest {
	userId: string
}

const requestOf = ({ idempotencyKey, addressId, expectedTotalMinor }: PlaceOrderVariables) => ({
	idempotencyKey,
	addressId,
	expectedTotalMinor,
})

/**
 * Places an order. Runs in the cart's mutation scope, so it waits for any cart change still on
 * its way. On success the cart and quotes refresh and the result is cached for the confirmation
 * screen. A request whose outcome is unknown is remembered (`unconfirmedOrder`) until one is known.
 */
export function usePlaceOrder() {
	const queryClient = useQueryClient()
	const userId = useCustomerId()
	const isCurrentCustomer = useIsCurrentCustomer()

	const mutation = useMutation({
		scope: { id: 'cart' },
		mutationFn: (variables: PlaceOrderVariables) => placeOrder(requestOf(variables)),
		onSuccess: (checkout, { userId }) => {
			forgetUnconfirmedOrder(userId)
			if (!isCurrentCustomer(userId)) return
			queryClient.setQueryData(queryKeys.checkout.placed(userId, checkout.id), checkout)
			void queryClient.invalidateQueries({ queryKey: queryKeys.cart.all })
			void queryClient.invalidateQueries({ queryKey: queryKeys.checkout.quotes })
		},
		onError: (error, variables) => {
			if (isOutcomeUnknown(error)) rememberUnconfirmedOrder(variables.userId, requestOf(variables))
			// Refused with nothing written. EL012 instead confirms the remembered request was placed.
			else if (toAppError(error).code !== 'EL012') forgetUnconfirmedOrder(variables.userId)
		},
	})

	return {
		/** Resolves with the placed checkout; rejects with an AppError (see `placeFailure`). */
		place: (request: PlaceOrderRequest): Promise<PlacedCheckout> => {
			if (userId === null) {
				return Promise.reject(
					new AppError('No signed-in customer', {
						kind: 'authentication',
						userMessage: copy.errors.sessionExpired,
					}),
				)
			}
			return mutation.mutateAsync({ ...request, userId })
		},
		isPending: mutation.isPending,
	}
}

/**
 * This checkout visit's idempotency key: the key of an order still unconfirmed (within
 * `unconfirmedAttemptTtlMs`), so coming back retries it, or a new one.
 */
export function useOrderKey(): string {
	const userId = useCustomerId()
	return useIdempotencyKey(getUnconfirmedOrder(userId)?.idempotencyKey ?? null)
}

/** The unconfirmed request, to resend after EL012: the server then returns the order it placed. */
export function useUnconfirmedOrder(): () => PlaceOrderRequest | null {
	const userId = useCustomerId()
	return () => getUnconfirmedOrder(userId)
}

/** A placed checkout by id (confirmation screen); null when unknown or not the caller's. */
export function usePlacedCheckout(checkoutId: string | null) {
	const userId = useCustomerId()
	return useQuery({
		queryKey: queryKeys.checkout.placed(userId ?? '', checkoutId ?? ''),
		queryFn: ({ signal }) => (checkoutId === null ? null : getPlacedCheckout(checkoutId, signal)),
		staleTime: appConfig.checkout.placedStaleTimeMs,
		enabled: userId !== null && checkoutId !== null,
	})
}
