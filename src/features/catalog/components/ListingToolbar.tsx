import { ScrollView, StyleSheet, View } from 'react-native'

import { AppText, Chip } from '@/components/ui'
import { appConfig } from '@/config/app'
import { copy, formatInteger, formatMessage } from '@/i18n'
import { layout, spacing } from '@/theme'

import type { AppliedFilter } from './filterLabels'
import type { ProductListFilters, ProductSort } from '../types'

const f = copy.catalog.filters

export interface ListingToolbarProps {
	filters: ProductListFilters
	/** Removable chips for the listing's scope (a search's category); not counted as filters. */
	scopeChips: readonly AppliedFilter[]
	filterChips: readonly AppliedFilter[]
	productCount: number | null
	onOpenFilters: () => void
	onChange: (next: ProductListFilters) => void
	onClearAll: () => void
}

export function ListingToolbar({
	filters,
	scopeChips,
	filterChips,
	productCount,
	onOpenFilters,
	onChange,
	onClearAll,
}: ListingToolbarProps) {
	const activeCount = filterChips.length
	const applied = [...scopeChips, ...filterChips]
	return (
		<View style={styles.container}>
			<View style={styles.row}>
				<Chip
					icon={{
						ios: 'line.3.horizontal.decrease',
						android: 'filter_list',
						web: 'filter_list',
					}}
					label={activeCount > 0 ? formatMessage(f.openCount, { count: activeCount }) : f.open}
					selected={activeCount > 0}
					accessibilityHint={openHint(copy.catalog.sort[filters.sort], activeCount)}
					onPress={onOpenFilters}
				/>
				{productCount !== null ? (
					<AppText variant='caption' color='textSecondary' style={styles.count}>
						{productCountText(productCount, filters.sort)}
					</AppText>
				) : null}
			</View>
			{applied.length > 0 ? (
				<ScrollView
					horizontal
					showsHorizontalScrollIndicator={false}
					contentContainerStyle={styles.applied}
				>
					{applied.map((filter) => (
						<Chip
							key={filter.key}
							label={filter.label}
							removable
							onPress={() => onChange(filter.without())}
						/>
					))}
					<Chip label={f.clearAll} onPress={onClearAll} />
				</ScrollView>
			) : null}
		</View>
	)
}

function openHint(sort: string, count: number): string {
	if (count === 0) return formatMessage(f.openHint, { sort })
	if (count === 1) return formatMessage(f.openHintOne, { sort })
	return formatMessage(f.openHintCount, { sort, count: formatInteger(count) })
}

function productCountText(count: number, sort: ProductSort): string {
	const { listing } = copy.catalog
	if (count === 1) return listing.productCountOne
	const cap = countCap(count, sort)
	if (cap !== null) return formatMessage(listing.productCountCapped, { count: formatInteger(cap) })
	return formatMessage(listing.productCount, { count: formatInteger(count) })
}

// Under relevance the list ends at its cap, so a larger count would promise rows it never shows.
function countCap(count: number, sort: ProductSort): number | null {
	const { relevanceResultCap, resultCountCap } = appConfig.search
	if (sort === 'relevance' && count > relevanceResultCap) return relevanceResultCap
	return count >= resultCountCap ? resultCountCap : null
}

const styles = StyleSheet.create({
	container: { gap: spacing.md, paddingVertical: spacing.md },
	row: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: spacing.md,
		paddingHorizontal: layout.screenPaddingHorizontal,
	},
	applied: { gap: spacing.sm, paddingHorizontal: layout.screenPaddingHorizontal },
	count: { flexShrink: 1, marginStart: 'auto' },
})
