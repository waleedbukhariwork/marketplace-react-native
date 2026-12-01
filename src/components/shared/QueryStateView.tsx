import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'

import { ErrorState, LoadingView } from '@/components/ui'
import { getErrorMessage } from '@/lib/errors'

export interface QueryStateViewProps<T> {
	query: UseQueryResult<T>
	children: (data: T) => ReactNode
	errorTitle?: string
}

/** Standard loading / error-with-retry / content rendering for every query-backed view. */
export function QueryStateView<T>({ query, children, errorTitle }: QueryStateViewProps<T>) {
	if (query.isPending) return <LoadingView />
	if (query.isError) {
		return (
			<ErrorState
				title={errorTitle}
				message={getErrorMessage(query.error) ?? ''}
				onRetry={() => void query.refetch()}
				isRetrying={query.isFetching}
			/>
		)
	}
	return <>{children(query.data)}</>
}
