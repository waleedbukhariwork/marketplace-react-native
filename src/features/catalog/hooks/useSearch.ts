import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { appConfig } from '@/config/app'
import { queryKeys } from '@/lib/query/queryKeys'

import { getSearchCorrection, getSearchSuggestions } from '../services/searchService'

/**
 * As-you-type suggestions for normalised (and already debounced) text. A newer text replaces
 * the query key, and TanStack aborts the request it no longer needs.
 */
export function useSearchSuggestions(query: string | null) {
	const enabled = query !== null && query.length >= appConfig.search.minSuggestLength
	return useQuery({
		queryKey: queryKeys.catalog.suggestions(query ?? ''),
		queryFn: ({ signal }) => getSearchSuggestions(query ?? '', signal),
		staleTime: appConfig.search.suggestStaleTimeMs,
		enabled,
		// Keep the last suggestions on screen while the next keystroke's arrive.
		placeholderData: enabled ? keepPreviousData : undefined,
		retry: false,
	})
}

/** Null data: the buyer's words were searched as typed. */
export function useSearchCorrection(query: string | null, { enabled = true } = {}) {
	return useQuery({
		queryKey: queryKeys.catalog.correction(query ?? ''),
		queryFn: ({ signal }) => getSearchCorrection(query ?? '', signal),
		staleTime: appConfig.catalog.listStaleTimeMs,
		enabled: enabled && query !== null,
	})
}
