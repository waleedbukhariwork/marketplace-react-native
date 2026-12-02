import type { ReactElement, ReactNode } from 'react'

import { ErrorState, InlineMessage, LoadingView } from '@/components/ui'
import { copy } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import type { QueryState } from '@/lib/query/queryState'

import {
	InlineErrorState,
	InlineOfflineState,
	LoadingPlaceholder,
	OfflineState,
} from './QueryPlaceholders'

export interface QueryStateViewProps<T> {
	query: QueryState<T>
	children: (data: T) => ReactNode
	errorTitle?: string
	/** First-load placeholder shaped like the content; a spinner when omitted. */
	skeleton?: ReactElement
	loadingLabel?: string
	/** False when the caller shows a failed refresh itself (or the content has no room for it). */
	showRefreshError?: boolean
	/**
	 * For a section inside a screen (a card): compact error and offline notices. The error shows
	 * `errorTitle` when given, else the error's own message.
	 */
	inline?: boolean
}

/**
 * Standard rendering for every query-backed view: content once there is data (kept, with a
 * notice, when a refresh fails), otherwise loading, offline or an error with retry.
 */
export function QueryStateView<T>({
	query,
	children,
	errorTitle,
	skeleton,
	loadingLabel,
	showRefreshError = true,
	inline = false,
}: QueryStateViewProps<T>) {
	if (query.data !== undefined) {
		const refreshError = showRefreshError && query.isRefetchError ? query.error : null
		return (
			<>
				<InlineMessage message={getErrorMessage(refreshError)} />
				{children(query.data)}
			</>
		)
	}
	if (query.isError && inline) {
		return (
			<InlineErrorState
				message={errorTitle ?? getErrorMessage(query.error) ?? copy.errors.generic}
				onRetry={() => void query.refetch()}
				isRetrying={query.isFetching}
			/>
		)
	}
	if (query.isError) {
		return (
			<ErrorState
				title={errorTitle}
				message={getErrorMessage(query.error) ?? copy.errors.generic}
				onRetry={() => void query.refetch()}
				isRetrying={query.isFetching}
			/>
		)
	}
	if (query.fetchStatus === 'paused') return inline ? <InlineOfflineState /> : <OfflineState />
	return skeleton ? (
		<LoadingPlaceholder skeleton={skeleton} label={loadingLabel} />
	) : (
		<LoadingView label={loadingLabel} />
	)
}
