import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

import { appConfig } from '@/config/app'
import { useCustomerId } from '@/features/auth/hooks/useCustomerId'
import type { AccountActionHandlers } from '@/features/auth/navigation/accountIntent'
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

/**
 * Saves or removes a product, updating every heart at once (optimistic) and rolling back if the
 * server refuses. Changes run one after another, so fast repeated taps end in the last state.
 */
export function useToggleWishlist() {
	const queryClient = useQueryClient()
	const userId = useCustomerId()
	const idsKey = queryKeys.wishlist.ids(userId ?? '')

	return useMutation({
		scope: { id: 'wishlist' },
		mutationFn: ({ productId, save }: WishlistChange) =>
			save ? saveToWishlist(productId) : removeFromWishlist(productId),
		onMutate: async ({ productId, save }: WishlistChange) => {
			await queryClient.cancelQueries({ queryKey: idsKey })
			const previous = queryClient.getQueryData<string[]>(idsKey)
			queryClient.setQueryData<string[]>(idsKey, (ids = []) =>
				save
					? ids.includes(productId)
						? ids
						: [...ids, productId]
					: ids.filter((id) => id !== productId),
			)
			return { previous }
		},
		onError: (_error, _change, context) => {
			if (context) queryClient.setQueryData(idsKey, context.previous)
		},
		onSettled: () => {
			if (userId === null) return
			void queryClient.invalidateQueries({ queryKey: queryKeys.wishlist.ids(userId) })
			void queryClient.invalidateQueries({ queryKey: queryKeys.wishlist.list(userId) })
		},
	})
}

/**
 * The root's handler for a save a guest started before signing in. `onError` lets the root
 * tell the buyer when it could not be finished.
 */
export function useWishlistIntentHandler(
	onError: (error: unknown) => void,
): AccountActionHandlers['saveToWishlist'] {
	const { mutate } = useToggleWishlist()
	return useCallback(
		({ productId }) => mutate({ productId, save: true }, { onError }),
		[mutate, onError],
	)
}
