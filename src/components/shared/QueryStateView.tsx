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
	/**
	 * Lays out the loading, offline and error states when the content brings its own screen
	 * layout (a full-screen page); `isError` lets an error be centred.
	 */
	frame?: (placeholder: ReactElement, state: { isError: boolean }) => ReactElement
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
