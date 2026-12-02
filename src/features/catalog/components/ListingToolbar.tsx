import { ScrollView, StyleSheet, View } from 'react-native'

import { AppText, Chip } from '@/components/ui'
import { appConfig } from '@/config/app'
import { copy, formatInteger, formatMessage } from '@/i18n'
import { layout, spacing } from '@/theme'

import type { AppliedFilter } from './filterLabels'
import type { ProductListFilters } from '../types'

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
					label={activeCount > 0 ? formatMessage(f.openCount, { count: activeCount }) : f.open}
					selected={activeCount > 0}
					accessibilityHint={
						activeCount > 0 ? formatMessage(f.openWithCount, { count: activeCount }) : undefined
					}
					onPress={onOpenFilters}
				/>
				<Chip
					label={formatMessage(copy.catalog.sort.label, {
						sort: copy.catalog.sort[filters.sort],
					})}
					onPress={onOpenFilters}
				/>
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
			) : productCount !== null ? (
				<AppText variant='caption' color='textSecondary' style={styles.count}>
					{productCountText(productCount)}
				</AppText>
			) : null}
		</View>
	)
}

function productCountText(count: number): string {
	const { listing } = copy.catalog
	if (count === 1) return listing.productCountOne
	if (count >= appConfig.search.resultCountCap) {
		return formatMessage(listing.productCountCapped, {
			count: formatInteger(appConfig.search.resultCountCap),
		})
	}
	return formatMessage(listing.productCount, { count: formatInteger(count) })
}

const styles = StyleSheet.create({
	container: { gap: spacing.md, paddingVertical: spacing.md },
	row: {
		flexDirection: 'row',
		flexWrap: 'wrap',
		gap: spacing.sm,
		paddingHorizontal: layout.screenPaddingHorizontal,
	},
	applied: { gap: spacing.sm, paddingHorizontal: layout.screenPaddingHorizontal },
	count: { paddingHorizontal: layout.screenPaddingHorizontal },
})
