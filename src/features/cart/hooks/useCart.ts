import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'

import { appConfig } from '@/config/app'
import { useAppRoute } from '@/features/auth/hooks/useAppRoute'
import { useCustomerId } from '@/features/auth/hooks/useCustomerId'
import { useBuyerCityId } from '@/features/catalog/hooks/buyerCity'
import { copy, formatMessage } from '@/i18n'
import { AppError } from '@/lib/errors'
import { queryKeys } from '@/lib/query/queryKeys'
import type { QueryState } from '@/lib/query/queryState'
import { useRefetchOnFocus } from '@/lib/query/useRefetchOnFocus'

import { addGuestLine, setGuestQuantity, useGuestCart } from './guestCart'
import { useGuestCartMergeState } from './guestCartMerge'
import { addToCart, getCart, quoteCart, setCartQuantity } from '../services/cartService'
import type { Cart } from '../types'

const EMPTY_CART: Cart = {
	lines: [],
	itemCount: 0,
	subtotalMinor: 0,
	currency: 'PKR',
	delivery: null,
	totalMinor: null,
}

/** The cart's query state (for `QueryStateView`): undefined data until the first price arrives. */
export type CartState = QueryState<Cart>

const EMPTY_GUEST_CART: CartState = {
	data: EMPTY_CART,
	error: null,
	isError: false,
	isRefetchError: false,
	isFetching: false,
	fetchStatus: 'idle',
	refetch: () => Promise.resolve(),
}

/**
 * The cart being shown: the account's server cart for customers, or the device cart priced by
 * the server for guests. Prices, limits and delivery are revalidated whenever the screen showing
 * it regains focus.
 */
export function useCart(): CartState {
	const route = useAppRoute()
	const userId = useCustomerId()
	const cityId = useBuyerCityId()
	const guestLines = useGuestCart()
	useRefetchOnFocus(queryKeys.cart.own(userId ?? '', cityId), { enabled: userId !== null })
	useRefetchOnFocus(queryKeys.cart.guestQuote(guestLines, cityId), {
		enabled: route === 'guest' && guestLines.length > 0,
	})
	return useCartQuery()
}

/** The cart from the shared cache, without focus revalidation. */
function useCartQuery({ quoteGuest = true }: { quoteGuest?: boolean } = {}): CartState {
	const route = useAppRoute()
	const userId = useCustomerId()
	const cityId = useBuyerCityId()
	const guestLines = useGuestCart()
	const isGuest = route === 'guest'
	const ownKey = queryKeys.cart.own(userId ?? '', cityId)
	const guestKey = queryKeys.cart.guestQuote(guestLines, cityId)

	const own = useQuery({
		queryKey: ownKey,
		queryFn: ({ signal }) => getCart(cityId, signal),
		staleTime: appConfig.cart.staleTimeMs,
		enabled: userId !== null,
	})
	const guest = useQuery({
		queryKey: guestKey,
		queryFn: ({ signal }) => quoteCart(guestLines, cityId, signal),
		staleTime: appConfig.cart.staleTimeMs,
		enabled: quoteGuest && isGuest && guestLines.length > 0,
		// A quantity change makes a new key; keep showing the last priced cart meanwhile.
		placeholderData: keepPreviousData,
	})

	if (isGuest && guestLines.length === 0) return EMPTY_GUEST_CART
	return isGuest ? guest : own
}

/**
 * Items in the cart for the tab badge. Guests count device lines (no request needed); customers
 * also count device lines still waiting to join the account, so they never seem to vanish.
 */
export function useCartCount(): number {
	const route = useAppRoute()
	const guestLines = useGuestCart()
	const merge = useGuestCartMergeState()
	const cart = useCartQuery({ quoteGuest: false })
	if (route === 'guest') return guestLines.reduce((total, line) => total + line.quantity, 0)
	return (cart.data?.itemCount ?? 0) + merge.waitingCount
}

interface CartChange {
	kind: 'add' | 'set'
	variantId: string
	quantity: number
}

/** A change, with the cart it was made to: the response belongs to that account and city only. */
interface CartRequest extends CartChange {
	userId: string
	cityId: string | null
}

const cartFull = () =>
	new AppError('Guest cart is full', {
		kind: 'validation',
		userMessage: formatMessage(copy.errors.cartFull, { max: appConfig.cart.maxLines }),
		code: 'EL009',
	})

/**
 * Adds and changes lines. Customers: one request each (run in order), the returned priced cart
 * replaces the cached one; a changed quantity shows at once and the totals follow. Guests: the
 * device cart changes and the new quote follows from its key.
 */
export function useCartActions() {
	const queryClient = useQueryClient()
	const route = useAppRoute()
	const userId = useCustomerId()
	const cityId = useBuyerCityId()
	// The account signed in now: a response arriving after sign-out must not reach the cache.
	const currentUserId = useRef(userId)
	useEffect(() => {
		currentUserId.current = userId
	}, [userId])

	const mutation = useMutation({
		scope: { id: 'cart' },
		mutationFn: ({ kind, variantId, quantity, cityId }: CartRequest) =>
			kind === 'add'
				? addToCart(variantId, quantity, cityId)
				: setCartQuantity(variantId, quantity, cityId),
		onMutate: async ({ kind, variantId, quantity, userId, cityId }: CartRequest) => {
			if (kind !== 'set') return undefined
			const key = queryKeys.cart.own(userId, cityId)
			await queryClient.cancelQueries({ queryKey: key })
			const previous = queryClient.getQueryData<Cart>(key)
			queryClient.setQueryData<Cart>(key, (cart) =>
				cart
					? {
							...cart,
							lines:
								quantity === 0
									? cart.lines.filter((line) => line.variantId !== variantId)
									: cart.lines.map((line) =>
											line.variantId === variantId ? { ...line, quantity } : line,
										),
						}
					: cart,
			)
			return { previous }
		},
		onSuccess: (cart, { userId, cityId }) => {
			if (userId !== currentUserId.current) return
			queryClient.setQueryData(queryKeys.cart.own(userId, cityId), cart)
			// A checkout quote prices this cart: it is out of date now.
			void queryClient.invalidateQueries({ queryKey: queryKeys.checkout.quotes })
		},
		// Restore the last cart the server accepted (a refetch alone waits for connectivity), then
		// revalidate it.
		onError: (_error, { userId, cityId }, context) => {
			if (userId !== currentUserId.current) return
			const key = queryKeys.cart.own(userId, cityId)
			if (context?.previous) queryClient.setQueryData(key, context.previous)
			void queryClient.invalidateQueries({ queryKey: key })
		},
	})

	const send = async (change: CartChange): Promise<void> => {
		if (userId === null)
			throw new AppError('No signed-in customer', {
				kind: 'authentication',
				userMessage: copy.errors.sessionExpired,
			})
		await mutation.mutateAsync({ ...change, userId, cityId })
	}

	const isGuest = route === 'guest'

	return {
		/** Resolves once the cart holds the line; rejects with an AppError the UI can show. */
		add: async (variantId: string, quantity = 1): Promise<void> => {
			if (isGuest) {
				if (!addGuestLine(variantId, quantity)) throw cartFull()
				return
			}
			await send({ kind: 'add', variantId, quantity })
		},
		/** 0 removes the line. */
		setQuantity: async (variantId: string, quantity: number): Promise<void> => {
			if (isGuest) {
				setGuestQuantity(variantId, quantity)
				return
			}
			await send({ kind: 'set', variantId, quantity })
		},
		/** A change is on its way to the server; totals shown may be out of date. */
		isUpdating: mutation.isPending,
	}
}
