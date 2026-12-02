import {
	focusManager,
	onlineManager,
	useInfiniteQuery,
	useQueryClient,
	type InfiniteData,
	type QueryKey,
} from '@tanstack/react-query'
import { useEffect, useEffectEvent, useMemo } from 'react'

import { appConfig } from '@/config/app'
import { toAppError } from '@/lib/errors'

import {
	clampPageSize,
	INVALID_CURSOR_CODE,
	type Page,
	type PageCursor,
	type PageRequest,
} from './page'
import { useRefresh } from './useRefresh'

/**
 * - `idle`: disabled and nothing cached (e.g. a search with no query yet)
 * - `loading`: first page in flight, or waiting for connectivity
 * - `error`: first page failed and nothing is shown
 * - `ready`: at least one page is available (it may be empty)
 */
export type PaginatedStatus = 'idle' | 'loading' | 'error' | 'ready'

export interface PaginatedQueryOptions<T> {
	/** From `queryKeys`; the page size is appended so different sizes never share pages. */
	queryKey: QueryKey
	fetchPage: (request: PageRequest) => Promise<Page<T>>
	/** Stable identity used for de-duplication and list keys. Define it outside the component. */
	getItemKey: (item: T) => string
	pageSize?: number
	enabled?: boolean
	staleTime?: number
}

export interface PaginatedQuery<T> {
	items: readonly T[]
	getItemKey: (item: T) => string
	status: PaginatedStatus
	/** Why the first page failed (`status === 'error'`). */
	error: unknown
	/** A refresh failed while earlier results stay visible. */
	refreshError: unknown
	/** Loading the next page failed; the loaded items stay visible. */
	nextPageError: unknown
	hasNextPage: boolean
	isFetchingNextPage: boolean
	/** A request is waiting for connectivity. */
	isPaused: boolean
	/** A user-initiated refresh is running (drives pull-to-refresh). */
	isRefreshing: boolean
	/** Retrying after a first-page error. */
	isRetrying: boolean
	/** Safe to call repeatedly (end-reached events): loads only when a next page can be fetched. */
	loadMore: () => void
	retryNextPage: () => void
	refresh: () => Promise<void>
	retry: () => void
}

type Pages<T> = InfiniteData<Page<T>, PageCursor | null>

const NO_ITEMS: readonly never[] = []

function firstPageOnly<T>(data: Pages<T> | undefined): Pages<T> | undefined {
	return data ? { pages: data.pages.slice(0, 1), pageParams: data.pageParams.slice(0, 1) } : data
}

function isInvalidCursor(error: unknown): boolean {
	return Boolean(error) && toAppError(error).code === INVALID_CURSOR_CODE
}

/**
 * The one pagination state machine. Every paginated list, whether it scrolls infinitely or
 * shows "Show more", reads through this hook and renders through `PaginatedList`.
 */
export function usePaginatedQuery<T>({
	queryKey,
	fetchPage,
	getItemKey,
	pageSize = appConfig.pagination.pageSize,
	enabled = true,
	staleTime,
}: PaginatedQueryOptions<T>): PaginatedQuery<T> {
	const queryClient = useQueryClient()
	const limit = clampPageSize(pageSize)
	const key = [...queryKey, { limit }]

	const query = useInfiniteQuery({
		queryKey: key,
		queryFn: ({ pageParam, signal }) => fetchPage({ cursor: pageParam, limit, signal }),
		initialPageParam: null as PageCursor | null,
		// An empty page ends the list even if a cursor came back, so a server fault cannot loop.
		getNextPageParam: (last) => (last.items.length > 0 ? last.nextCursor : null),
		enabled,
		staleTime,
		// The default re-walks every loaded page (one request each); `restartWhenStale` refetches
		// only the first.
		refetchOnMount: false,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
	})

	const restartWhenStale = useEffectEvent(() => {
		if (!enabled || !query.isStale || query.isFetching || !query.data) return
		if (!focusManager.isFocused() || !onlineManager.isOnline()) return
		queryClient.setQueryData<Pages<T>>(key, firstPageOnly)
		void query.refetch()
	})
	useEffect(() => {
		restartWhenStale()
		const unsubscribeFocus = focusManager.subscribe(() => restartWhenStale())
		const unsubscribeOnline = onlineManager.subscribe(() => restartWhenStale())
		return () => {
			unsubscribeFocus()
			unsubscribeOnline()
		}
	}, [])

	const pages = query.data?.pages
	const items = useMemo(() => {
		if (!pages) return NO_ITEMS
		// Rows can shift between page requests (new listings, re-ranking); keep the first copy.
		const seen = new Set<string>()
		const unique: T[] = []
		for (const page of pages) {
			for (const item of page.items) {
				const itemKey = getItemKey(item)
				if (seen.has(itemKey)) continue
				seen.add(itemKey)
				unique.push(item)
			}
		}
		return unique
	}, [pages, getItemKey])

	// Restart from the first page: re-walking every old cursor is slow and can skip or repeat rows
	// that moved since they were loaded.
	const { refreshing: isRefreshing, refresh } = useRefresh(() => {
		queryClient.setQueryData<Pages<T>>(key, firstPageOnly)
		return query.refetch()
	})

	const fetchNext = (options?: { cancelRefetch: boolean }) => {
		void query.fetchNextPage(options).then((result) => {
			// The server no longer accepts this cursor (ordering changed): start over from the top.
			if (result.isFetchNextPageError && isInvalidCursor(result.error)) void refresh()
		})
	}

	const hasData = query.data !== undefined
	const status: PaginatedStatus = hasData
		? 'ready'
		: query.isError
			? 'error'
			: enabled
				? 'loading'
				: 'idle'

	return {
		items,
		getItemKey,
		status,
		error: hasData ? null : query.error,
		refreshError: hasData && query.isRefetchError ? query.error : null,
		nextPageError: query.isFetchNextPageError ? query.error : null,
		hasNextPage: query.hasNextPage,
		isFetchingNextPage: query.isFetchingNextPage,
		isPaused: query.isPaused,
		isRefreshing,
		isRetrying: !hasData && query.isFetching,
		loadMore: () => {
			if (
				!query.hasNextPage ||
				query.isFetchingNextPage ||
				query.isFetchNextPageError ||
				query.isPaused
			) {
				return
			}
			// Never cancel an in-flight refresh just because the list reached its end.
			fetchNext({ cancelRefetch: false })
		},
		retryNextPage: () => {
			if (query.isFetchingNextPage) return
			if (isInvalidCursor(query.error)) {
				void refresh()
				return
			}
			fetchNext()
		},
		refresh,
		retry: () => void query.refetch(),
	}
}
