import { hashKey, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { useFocusEffect } from 'expo-router'
import { useCallback } from 'react'

import { firstPageOnly, type Pages } from './page'

/**
 * Revalidates stale data when its screen regains focus (app foreground: `appLifecycle`).
 * `paginated` lists restart from their first page, as `usePaginatedQuery` does.
 */
export function useRefetchOnFocus(
	queryKey: QueryKey,
	{ enabled, paginated = false }: { enabled: boolean; paginated?: boolean },
): void {
	const queryClient = useQueryClient()
	const queryHash = hashKey(queryKey)
	useFocusEffect(
		useCallback(() => {
			if (!enabled) return
			const query = queryClient.getQueryCache().get(queryHash)
			// Never restart a request that is already running (the first focus mounts and fetches).
			if (!query?.isActive() || !query.isStale() || query.state.fetchStatus !== 'idle') return
			if (paginated) queryClient.setQueryData<Pages<unknown>>(query.queryKey, firstPageOnly)
			void queryClient.refetchQueries(
				{ queryKey: query.queryKey, exact: true, type: 'active' },
				{ cancelRefetch: false },
			)
		}, [queryClient, queryHash, enabled, paginated]),
	)
}
