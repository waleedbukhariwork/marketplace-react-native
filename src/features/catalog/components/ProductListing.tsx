import { router } from 'expo-router'
import { useState, type ReactElement, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { PaginatedList } from '@/components/shared/PaginatedList'
import { Button, type EmptyStateProps } from '@/components/ui'
import { hrefs } from '@/config/routes'
import { copy } from '@/i18n'
import { spacing } from '@/theme'

import { appliedFilters, type AppliedFilter } from './filterLabels'
import { FilterSheet } from './FilterSheet'
import { ListingToolbar } from './ListingToolbar'
import { ProductGridSkeleton } from './ProductGridSkeleton'
import { ProductTile } from './ProductTile'
import { useCatalogFacets, useProductList } from '../hooks/useCatalog'
import type { ProductCard, ProductListFilters } from '../types'

const t = copy.catalog.listing
const GRID_COLUMNS = 2

export interface ProductListingProps {
	filters: ProductListFilters
	onChange: (next: ProductListFilters) => void
	/** Removes every filter, including `scopeChips`. */
	onClearAll: () => void
	/** Above the toolbar in every state (e.g. a search's "Showing results for"). */
	intro?: ReactElement
	/** Removable chips the screen owns (a search's category scope), before the filter chips. */
	scopeChips?: readonly AppliedFilter[]
	/** Nothing to show and nothing applied that could be removed. */
	empty: EmptyStateProps
	errorTitle: string
	enabled?: boolean
	/** An action over each tile's photo (the wishlist heart). */
	renderTileAccessory?: (product: ProductCard) => ReactNode
}

/**
 * A filterable, sortable product grid: the one listing behind categories and search results.
 * Filters come from and go back to the route, through `onChange`.
 */
export function ProductListing({
	filters,
	onChange,
	onClearAll,
	intro,
	scopeChips = [],
	empty,
	errorTitle,
	enabled = true,
	renderTileAccessory,
}: ProductListingProps) {
	const insets = useSafeAreaInsets()
	const [filtersOpen, setFiltersOpen] = useState(false)
	const products = useProductList(filters, { enabled })
	const facets = useCatalogFacets(filters, { enabled })
	const filterChips = appliedFilters(filters, facets.data)

	return (
		<View style={styles.root}>
			<PaginatedList
				query={products}
				mode='infinite'
				numColumns={GRID_COLUMNS}
				errorTitle={errorTitle}
				header={
					<View>
						{intro}
						<ListingToolbar
							filters={filters}
							scopeChips={scopeChips}
							filterChips={filterChips}
							productCount={facets.data?.productCount ?? null}
							onOpenFilters={() => setFiltersOpen(true)}
							onChange={onChange}
							onClearAll={onClearAll}
						/>
					</View>
				}
				skeleton={<ProductGridSkeleton />}
				empty={
					scopeChips.length + filterChips.length > 0
						? {
								icon: {
									ios: 'line.3.horizontal.decrease.circle',
									android: 'filter_list_off',
									web: 'filter_list_off',
								},
								title: t.noMatchesTitle,
								description: t.noMatchesDescription,
								action: (
									<Button
										label={copy.catalog.filters.clearAll}
										variant='secondary'
										onPress={onClearAll}
									/>
								),
							}
						: empty
				}
				renderItem={(product) => (
					<View style={styles.cell}>
						<ProductTile
							product={product}
							onPress={() => router.push(hrefs.product(product.slug))}
							accessory={renderTileAccessory?.(product)}
						/>
					</View>
				)}
				contentContainerStyle={{ paddingHorizontal: spacing.sm, paddingBottom: insets.bottom }}
			/>
			{filtersOpen ? (
				<FilterSheet
					filters={filters}
					facets={facets.data}
					onClose={() => setFiltersOpen(false)}
					onApply={(next) => {
						setFiltersOpen(false)
						onChange(next)
					}}
				/>
			) : null}
		</View>
	)
}

const styles = StyleSheet.create({
	root: { flex: 1 },
	cell: { padding: spacing.sm },
})
