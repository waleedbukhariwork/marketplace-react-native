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
	/** Spinner when omitted. */
	skeleton?: ReactElement
	loadingLabel?: string
	/** False when the caller shows a failed refresh itself (or the content has no room for it). */
	showRefreshError?: boolean
	/** Compact notices for a section inside a screen; shows `errorTitle` when given. */
	inline?: boolean
	/** Lays out the non-content states when the content owns the screen layout. */
	frame?: (placeholder: ReactElement, state: { isError: boolean }) => ReactElement
}

/** Content when there is data (kept if a refresh fails), else loading, offline or retry. */
export function QueryStateView<T>({
	query,
	children,
	errorTitle,
	skeleton,
	loadingLabel,
	showRefreshError = true,
	inline = false,
	frame,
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
	const placeholder = (
		<Placeholder
			query={query}
			errorTitle={errorTitle}
			skeleton={skeleton}
			loadingLabel={loadingLabel}
			inline={inline}
		/>
	)
	return frame ? frame(placeholder, { isError: query.isError }) : placeholder
}

function Placeholder<T>({
	query,
	errorTitle,
	skeleton,
	loadingLabel,
	inline,
}: Pick<QueryStateViewProps<T>, 'query' | 'errorTitle' | 'skeleton' | 'loadingLabel' | 'inline'>) {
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
