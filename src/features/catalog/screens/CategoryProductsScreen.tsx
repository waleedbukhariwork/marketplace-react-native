import { Stack, router, useLocalSearchParams } from 'expo-router'

import { EmptyState, Screen } from '@/components/ui'
import { WishlistButton } from '@/features/wishlist/components/WishlistButton'
import { copy } from '@/i18n'

import { ProductListing } from '../components/ProductListing'
import { useCategory } from '../hooks/useCatalog'
import {
	emptyFilters,
	filtersFromParams,
	filtersToParams,
	slugSchema,
} from '../schemas/catalogSchemas'
import type { ProductListFilters } from '../types'

const t = copy.catalog.listing

export function CategoryProductsScreen() {
	const params = useLocalSearchParams()

	const slugParam = Array.isArray(params.slug) ? params.slug[0] : params.slug
	const slugResult = slugSchema.safeParse(slugParam)
	const slug = slugResult.success ? slugResult.data : null
	// Filters live in the route, so they survive back navigation and deep links share them.
	const filters = filtersFromParams(slug, params)
	const category = useCategory(slug)

	const update = (next: ProductListFilters) => router.setParams(filtersToParams(next, filters))

	if (slug === null || (category.isSuccess && category.data === null)) {
		return (
			<Screen edges={['bottom', 'left', 'right']}>
				<Stack.Screen options={{ title: t.fallbackTitle }} />
				<EmptyState
					icon={{ ios: 'questionmark.folder', android: 'folder_off', web: 'folder_off' }}
					title={t.notFoundTitle}
					description={t.notFoundDescription}
				/>
			</Screen>
		)
	}

	return (
		<>
			<Stack.Screen options={{ title: category.data?.name ?? t.fallbackTitle }} />
			<ProductListing
				filters={filters}
				onChange={update}
				onClearAll={() => update(emptyFilters(slug, filters.query, filters.exactQuery))}
				errorTitle={t.loadFailedTitle}
				renderTileAccessory={(product) => <WishlistButton product={product} appearance='overlay' />}
				empty={{
					icon: { ios: 'shippingbox', android: 'inventory_2', web: 'inventory_2' },
					title: t.emptyTitle,
					description: t.emptyDescription,
				}}
			/>
		</>
	)
}
