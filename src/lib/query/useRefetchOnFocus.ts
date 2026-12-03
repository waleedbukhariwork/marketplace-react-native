import { hashKey, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { useFocusEffect } from 'expo-router'
import { useCallback } from 'react'

/**
 * Revalidates a query each time its screen regains focus (e.g. back from another product), but
 * only when its data is stale. Foregrounding the app is already handled by `appLifecycle`.
 */
export function useRefetchOnFocus(queryKey: QueryKey, { enabled }: { enabled: boolean }): void {
	const queryClient = useQueryClient()
	const queryHash = hashKey(queryKey)
	useFocusEffect(
		useCallback(() => {
			if (!enabled) return
			void queryClient.refetchQueries(
				{ predicate: (query) => query.queryHash === queryHash, stale: true, type: 'active' },
				// Never restart a request that is already running (the first focus mounts and fetches).
				{ cancelRefetch: false },
			)
		}, [queryClient, queryHash, enabled]),
	)
}
