import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { appConfig } from '@/config/app'
import { noSignedInCustomer, useCustomerId } from '@/features/auth/hooks/useCustomerId'
import { useIsCurrentCustomer } from '@/features/auth/hooks/useIsCurrentCustomer'
import type { AccountActionHandlers } from '@/features/auth/navigation/accountIntent'
import { createPendingChanges } from '@/lib/query/pendingChanges'
import { queryKeys } from '@/lib/query/queryKeys'
import { usePaginatedQuery } from '@/lib/query/usePaginatedQuery'

import {
	listWishlist,
	listWishlistIds,
	removeFromWishlist,
	saveToWishlist,
} from '../services/wishlistService'
import type { WishlistItem } from '../types'

const itemKey = (item: WishlistItem) => item.productId
// Module scope: a stable `select` keeps the same Set until the ids change, so hearts do not
// re-render on every render of their screen.
const toIdSet = (ids: string[]) => new Set(ids)

/** Saved product ids; empty for guests. Drives every heart in the shop. */
export function useWishlistIds() {
	const userId = useCustomerId()
	return useQuery({
		queryKey: queryKeys.wishlist.ids(userId ?? ''),
		queryFn: ({ signal }) => listWishlistIds(signal),
		staleTime: appConfig.wishlist.staleTimeMs,
		enabled: userId !== null,
		select: toIdSet,
	})
}

export function useWishlistPage() {
	const userId = useCustomerId()
	return usePaginatedQuery({
		queryKey: queryKeys.wishlist.list(userId ?? ''),
		fetchPage: listWishlist,
		getItemKey: itemKey,
		staleTime: appConfig.wishlist.staleTimeMs,
		enabled: userId !== null,
	})
}

export interface WishlistChange {
	productId: string
	save: boolean
}

/** A change with the account it was made for: its outcome belongs to that account only. */
interface WishlistRequest extends WishlistChange {
	userId: string
}

const withChange = (ids: string[], { productId, save }: WishlistChange) =>
	save
		? ids.includes(productId)
			? ids
			: [...ids, productId]
		: ids.filter((id) => id !== productId)

const pendingIds = createPendingChanges<string[], WishlistRequest>(withChange)

/**
 * Every heart updates at once and the server decides. Changes run one after another; a failure
 * drops only its own change, so fast taps end in the last state the buyer chose.
 */
export function useToggleWishlist() {
	const queryClient = useQueryClient()
	const userId = useCustomerId()
	const isCurrentCustomer = useIsCurrentCustomer()

	const mutation = useMutation({
		scope: { id: 'wishlist' },
		mutationFn: ({ productId, save }: WishlistRequest) =>
			save ? saveToWishlist(productId) : removeFromWishlist(productId),
		onMutate: async (request: WishlistRequest) => {
			const key = queryKeys.wishlist.ids(request.userId)
			const shown = pendingIds.start(queryClient, key, request)
			await queryClient.cancelQueries({ queryKey: key })
			queryClient.setQueryData<string[]>(key, shown ?? withChange([], request))
		},
		onSuccess: (_result, request) => settle(request, true),
		onError: (_error, request) => settle(request, false),
	})

	function settle(request: WishlistRequest, accepted: boolean) {
		const key = queryKeys.wishlist.ids(request.userId)
		const { shown, idle } = pendingIds.finish(
			queryClient,
			key,
			request,
			accepted ? (confirmed) => confirmed && withChange(confirmed, request) : undefined,
		)
		if (!isCurrentCustomer(request.userId)) return
		if (shown) queryClient.setQueryData<string[]>(key, shown)
		if (!idle) return
		void queryClient.invalidateQueries({ queryKey: key })
		void queryClient.invalidateQueries({ queryKey: queryKeys.wishlist.list(request.userId) })
	}

	return {
		isPending: mutation.isPending,
		/** Rejects with an AppError the UI can show. */
		toggle: async (change: WishlistChange): Promise<void> => {
			if (userId === null) throw noSignedInCustomer()
			await mutation.mutateAsync({ ...change, userId })
		},
	}
}

/**
 * The root's handler for a save a guest started before signing in. `onError` lets the root
 * tell the buyer when it could not be finished.
 */
export function useWishlistIntentHandler(
	onError: (error: unknown) => void,
): AccountActionHandlers['saveToWishlist'] {
	const { toggle } = useToggleWishlist()
	return ({ productId }) => {
		toggle({ productId, save: true }).catch(onError)
	}
}
