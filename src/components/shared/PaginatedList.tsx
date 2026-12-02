import { FlashList, type FlashListProps } from '@shopify/flash-list'
import type { ReactElement } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'

import {
	AppText,
	Button,
	EmptyState,
	ErrorState,
	InlineMessage,
	type EmptyStateProps,
} from '@/components/ui'
import { appConfig } from '@/config/app'
import { copy } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import type { PaginatedQuery } from '@/lib/query/usePaginatedQuery'
import { spacing, useTheme } from '@/theme'

import { LoadingPlaceholder, OfflineState } from './QueryPlaceholders'

/**
 * - `infinite`: the next page loads as the user nears the end (catalog, search, listings).
 * - `loadMore`: the next page loads on an explicit "Show more" (history-style lists where the
 *   user should stay in control of how much is loaded).
 */
export type PaginationMode = 'infinite' | 'loadMore'

export interface PaginatedListProps<T> {
	query: PaginatedQuery<T>
	mode: PaginationMode
	renderItem: (item: T, index: number) => ReactElement
	/** First-load placeholder shaped like the real rows, so the layout does not jump. */
	skeleton: ReactElement
	empty: EmptyStateProps
	/** Stays visible in every state (filters, titles), so context never disappears on error. */
	header?: ReactElement
	errorTitle?: string
	numColumns?: number
	contentContainerStyle?: FlashListProps<T>['contentContainerStyle']
	refreshable?: boolean
	showEndLabel?: boolean
	testID?: string
}

export function PaginatedList<T>({
	query,
	mode,
	renderItem,
	skeleton,
	empty,
	header,
	errorTitle,
	numColumns,
	contentContainerStyle,
	refreshable = true,
	showEndLabel = false,
	testID,
}: PaginatedListProps<T>) {
	if (query.status !== 'ready') {
		return (
			<View style={styles.fill} testID={testID}>
				{header}
				<PaginatedPlaceholder query={query} skeleton={skeleton} errorTitle={errorTitle} />
			</View>
		)
	}

	const refreshError = getErrorMessage(query.refreshError)

	return (
		<FlashList
			testID={testID}
			data={query.items}
			keyExtractor={query.getItemKey}
			renderItem={({ item, index }) => renderItem(item, index)}
			numColumns={numColumns}
			contentContainerStyle={contentContainerStyle}
			ListHeaderComponent={
				header || refreshError ? (
					<View>
						{header}
						{refreshError ? (
							<View style={styles.notice}>
								<InlineMessage message={refreshError} />
							</View>
						) : null}
					</View>
				) : null
			}
			ListEmptyComponent={<EmptyState {...empty} />}
			ListFooterComponent={
				<PaginationFooter query={query} mode={mode} showEndLabel={showEndLabel} />
			}
			onEndReached={mode === 'infinite' ? query.loadMore : undefined}
			onEndReachedThreshold={appConfig.pagination.endReachedThreshold}
			refreshing={refreshable ? query.isRefreshing : false}
			onRefresh={refreshable ? () => void query.refresh() : undefined}
		/>
	)
}

interface PaginatedPlaceholderProps<T> {
	query: PaginatedQuery<T>
	skeleton: ReactElement
	errorTitle?: string
}

function PaginatedPlaceholder<T>({ query, skeleton, errorTitle }: PaginatedPlaceholderProps<T>) {
	if (query.status === 'error') {
		return (
			<ErrorState
				title={errorTitle}
				message={getErrorMessage(query.error) ?? copy.errors.generic}
				onRetry={query.retry}
				isRetrying={query.isRetrying}
			/>
		)
	}
	if (query.status === 'loading' && query.isPaused) return <OfflineState />
	if (query.status === 'loading') {
		return <LoadingPlaceholder skeleton={skeleton} label={copy.pagination.loading} />
	}
	return null
}

interface PaginationFooterProps<T> {
	query: PaginatedQuery<T>
	mode: PaginationMode
	showEndLabel: boolean
}

function PaginationFooter<T>({ query, mode, showEndLabel }: PaginationFooterProps<T>) {
	const { colors } = useTheme()

	if (query.hasNextPage && query.isPaused) {
		return (
			<View style={styles.footer}>
				<AppText variant='callout' color='textSecondary' align='center'>
					{copy.pagination.offlineMore}
				</AppText>
			</View>
		)
	}
	if (query.isFetchingNextPage) {
		return (
			<View
				style={styles.footer}
				accessible
				accessibilityRole='progressbar'
				accessibilityLabel={copy.pagination.loadingMore}
				accessibilityLiveRegion='polite'
			>
				<ActivityIndicator color={colors.primary} />
			</View>
		)
	}
	const nextPageError = getErrorMessage(query.nextPageError)
	if (nextPageError) {
		return (
			<View style={styles.footer}>
				<InlineMessage message={nextPageError} />
				<Button label={copy.common.tryAgain} variant='secondary' onPress={query.retryNextPage} />
			</View>
		)
	}
	if (query.hasNextPage) {
		return mode === 'loadMore' ? (
			<View style={styles.footer}>
				<Button label={copy.pagination.showMore} variant='secondary' onPress={query.loadMore} />
			</View>
		) : (
			<View style={styles.footer} />
		)
	}
	if (showEndLabel && query.items.length > 0) {
		return (
			<View style={styles.footer}>
				<AppText variant='caption' color='textSecondary' align='center'>
					{copy.pagination.end}
				</AppText>
			</View>
		)
	}
	return <View style={styles.footer} />
}

const styles = StyleSheet.create({
	fill: { flex: 1 },
	notice: { paddingVertical: spacing.sm },
	footer: { gap: spacing.md, paddingVertical: spacing.xl },
})
