import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { AccessibilityInfo } from 'react-native'

import { appConfig } from '@/config/app'
import { noSignedInCustomer, useCustomerId } from '@/features/auth/hooks/useCustomerId'
import { useIsCurrentCustomer } from '@/features/auth/hooks/useIsCurrentCustomer'
import type { AccountActionHandlers } from '@/features/auth/navigation/accountIntent'
import { useBuyerCityId } from '@/features/catalog/hooks/buyerCity'
import { copy } from '@/i18n'
import { createPendingChanges } from '@/lib/query/pendingChanges'
import { queryKeys } from '@/lib/query/queryKeys'
import type { QueryState } from '@/lib/query/queryState'
import { useRefetchOnFocus } from '@/lib/query/useRefetchOnFocus'

import { addToCart, getCart, setCartQuantity } from '../services/cartService'
import type { Cart } from '../types'

/** The cart's query state (for `QueryStateView`): undefined data until the first price arrives. */
export type CartState = QueryState<Cart>

/** The signed-in customer's cart (guests have none), revalidated when its screen regains focus. */
export function useCart(): CartState {
	const userId = useCustomerId()
	const cityId = useBuyerCityId()
	useRefetchOnFocus(queryKeys.cart.own(userId ?? '', cityId), { enabled: userId !== null })
	return useCartQuery()
}

/** The cart from the shared cache, without focus revalidation. */
function useCartQuery(): CartState {
	const userId = useCustomerId()
	const cityId = useBuyerCityId()
	return useQuery({
		queryKey: queryKeys.cart.own(userId ?? '', cityId),
		queryFn: ({ signal }) => getCart(cityId, signal),
		staleTime: appConfig.cart.staleTimeMs,
		enabled: userId !== null,
	})
}

/** Variants in the account cart, as the server last priced it; empty for guests. */
export function useCartVariantIds(): ReadonlySet<string> {
	const lines = useCartQuery().data?.lines
	return useMemo(() => new Set(lines?.map((line) => line.variantId)), [lines])
}

/** Items in the cart for the tab badge; 0 for guests, who have no cart. */
export function useCartCount(): number {
	return useCartQuery().data?.itemCount ?? 0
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

/** One request per change, in order, each returning the priced cart. */
export function useCartActions() {
	const queryClient = useQueryClient()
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

	return {
		/** Resolves once the cart holds the line; rejects with an AppError the UI can show. */
		add: (variantId: string): Promise<void> => send({ kind: 'add', variantId, quantity: 1 }),
		/** 0 removes the line. */
		setQuantity: (variantId: string, quantity: number): Promise<void> =>
			send({ kind: 'set', variantId, quantity }),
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
