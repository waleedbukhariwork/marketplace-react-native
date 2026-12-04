import type { FetchStatus } from '@tanstack/react-query'

/**
 * What `QueryStateView` reads from a query result. A `UseQueryResult` satisfies it; a hook that
 * composes queries (the cart) returns one too.
 */
export interface QueryState<T> {
	data: T | undefined
	error: unknown
	isError: boolean
	isRefetchError: boolean
	isFetching: boolean
	fetchStatus: FetchStatus
	refetch: () => Promise<unknown>
}
