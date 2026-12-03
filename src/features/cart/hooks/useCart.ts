import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { AccessibilityInfo } from 'react-native'

import { appConfig } from '@/config/app'
import { useAppRoute } from '@/features/auth/hooks/useAppRoute'
import { noSignedInCustomer, useCustomerId } from '@/features/auth/hooks/useCustomerId'
import { useIsCurrentCustomer } from '@/features/auth/hooks/useIsCurrentCustomer'
import type { AccountActionHandlers } from '@/features/auth/navigation/accountIntent'
import { useBuyerCityId } from '@/features/catalog/hooks/buyerCity'
import { copy } from '@/i18n'
import { createPendingChanges } from '@/lib/query/pendingChanges'
import { queryKeys } from '@/lib/query/queryKeys'
import type { QueryState } from '@/lib/query/queryState'
import { useRefetchOnFocus } from '@/lib/query/useRefetchOnFocus'

import { countGuestItems, setGuestQuantity, useGuestCart } from './guestCart'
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
 * The account cart for customers, or the device cart priced by the server for guests;
 * revalidated whenever the screen showing it regains focus.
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

/** Variants in the account cart, as the server last priced it; empty for guests. */
export function useCartVariantIds(): ReadonlySet<string> {
	const route = useAppRoute()
	const cart = useCartQuery({ quoteGuest: false })
	const lines = route === 'customer' ? cart.data?.lines : undefined
	return useMemo(() => new Set(lines?.map((line) => line.variantId)), [lines])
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
	if (route === 'guest') return countGuestItems(guestLines)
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

/** The cart with a quantity change shown, before the server has priced it. */
function withChange(cart: Cart, { kind, variantId, quantity }: CartChange): Cart {
	if (kind !== 'set') return cart
	return {
		...cart,
		lines:
			quantity === 0
				? cart.lines.filter((line) => line.variantId !== variantId)
				: cart.lines.map((line) => (line.variantId === variantId ? { ...line, quantity } : line)),
	}
}

const pendingCart = createPendingChanges<Cart, CartRequest>(withChange)

/**
 * Customers: one request per change, in order, each returning the priced cart.
 * Guests: the device cart changes and the quote follows from its key.
 */
export function useCartActions() {
	const queryClient = useQueryClient()
	const route = useAppRoute()
	const userId = useCustomerId()
	const cityId = useBuyerCityId()
	const isCurrentCustomer = useIsCurrentCustomer()

	const mutation = useMutation({
		scope: { id: 'cart' },
		mutationFn: ({ kind, variantId, quantity, cityId }: CartRequest) =>
			kind === 'add'
				? addToCart(variantId, quantity, cityId)
				: setCartQuantity(variantId, quantity, cityId),
		// Runs at once even while earlier changes wait their turn in the scope.
		onMutate: async (request: CartRequest) => {
			const key = queryKeys.cart.own(request.userId, request.cityId)
			const shown = pendingCart.start(queryClient, key, request)
			if (request.kind !== 'set') return
			await queryClient.cancelQueries({ queryKey: key })
			queryClient.setQueryData<Cart>(key, shown)
		},
		onSuccess: (cart, request) => {
			const key = queryKeys.cart.own(request.userId, request.cityId)
			const { shown } = pendingCart.finish(queryClient, key, request, () => cart)
			if (!isCurrentCustomer(request.userId)) return
			queryClient.setQueryData(key, shown)
			// A checkout quote prices this cart: it is out of date now.
			void queryClient.invalidateQueries({ queryKey: queryKeys.checkout.quotes })
		},
		// Back to the last cart the server accepted, with later changes still shown (a refetch
		// alone waits for connectivity); revalidated once nothing else is on its way.
		onError: (_error, request) => {
			const key = queryKeys.cart.own(request.userId, request.cityId)
			const { shown, idle } = pendingCart.finish(queryClient, key, request)
			if (!isCurrentCustomer(request.userId)) return
			queryClient.setQueryData<Cart>(key, shown)
			if (idle) void queryClient.invalidateQueries({ queryKey: key })
		},
	})

	const send = async (change: CartChange): Promise<void> => {
		if (userId === null) throw noSignedInCustomer()
		await mutation.mutateAsync({ ...change, userId, cityId })
	}

	const isGuest = route === 'guest'

	return {
		/** Account carts only; resolves once the cart holds the line, else rejects with an AppError. */
		add: (variantId: string): Promise<void> => send({ kind: 'add', variantId, quantity: 1 }),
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

/**
 * The root's handler for an add a guest started before signing in. `onError` lets the root tell
 * the buyer when it could not be finished.
 */
export function useCartIntentHandler(
	onError: (error: unknown) => void,
): AccountActionHandlers['addToCart'] {
	const { add } = useCartActions()
	return ({ variantId }) => {
		add(variantId).then(() => AccessibilityInfo.announceForAccessibility(copy.cart.added), onError)
	}
}
