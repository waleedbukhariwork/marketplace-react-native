import { render, screen } from '@testing-library/react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { emptyFilters } from '@/features/catalog/schemas/catalogSchemas'
import type { CatalogFacets, FilterCounts, ProductListFilters } from '@/features/catalog/types'
import { copy } from '@/i18n'

import { FilterSheet } from '../FilterSheet'

const f = copy.catalog.filters
const metrics = {
	frame: { x: 0, y: 0, width: 390, height: 844 },
	insets: { top: 0, left: 0, right: 0, bottom: 0 },
}

// Headphones: every one new, in stock, without PTA, rated 4+, from one of two brands.
const headphoneCounts: FilterCounts = {
	inStock: 10,
	ptaApproved: 0,
	conditions: [{ value: 'new', count: 10 }],
	warranties: [
		{ value: 'brand_official', count: 6 },
		{ value: 'seller', count: 4 },
	],
	ratings: [
		{ value: 4, count: 10 },
		{ value: 3, count: 10 },
	],
}
const headphones: CatalogFacets = {
	productCount: 10,
	price: { minMinor: 300000, maxMinor: 4500000 },
	counts: headphoneCounts,
	brands: [
		{ value: 'sony', label: 'Sony', count: 6 },
		{ value: 'jbl', label: 'JBL', count: 4 },
	],
	specs: [],
}

const renderSheet = (
	facets: CatalogFacets | undefined,
	filters: Partial<ProductListFilters> = {},
) =>
	render(
		<SafeAreaProvider initialMetrics={metrics}>
			<FilterSheet
				filters={{ ...emptyFilters('headphones'), ...filters }}
				facets={facets}
				onApply={jest.fn()}
				onClose={jest.fn()}
			/>
		</SafeAreaProvider>,
	)

const heading = (name: string) => screen.queryByRole('header', { name })
const toggle = (name: string) => screen.queryByRole('switch', { name })

it('offers only the filters that narrow this listing', async () => {
	await renderSheet(headphones)

	expect(heading(f.brand)).toBeOnTheScreen()
	expect(screen.getByRole('checkbox', { name: 'Sony (6)' })).toBeOnTheScreen()
	expect(heading(f.warranty)).toBeOnTheScreen()
	expect(heading(f.price)).toBeOnTheScreen()

	// Every one is new, in stock, PTA-free and rated 4+: none of these would change the list.
	expect(heading(f.condition)).toBeNull()
	expect(heading(f.trust)).toBeNull()
	expect(toggle(f.ptaApprovedOnly)).toBeNull()
	expect(heading(f.rating)).toBeNull()
})

it('offers PTA and stock where some matches differ (phones)', async () => {
	await renderSheet({
		...headphones,
		counts: { ...headphoneCounts, inStock: 7, ptaApproved: 6 },
	})

	expect(toggle(f.inStockOnly)).toBeOnTheScreen()
	expect(toggle(f.ptaApprovedOnly)).toBeOnTheScreen()
})

it('keeps a filter that is on, so it can be switched off', async () => {
	await renderSheet(headphones, { ptaApprovedOnly: true, conditions: ['used'] })

	expect(toggle(f.ptaApprovedOnly)).toBeOnTheScreen()
	expect(
		screen.getByRole('checkbox', { name: copy.catalog.condition.used + ' (0)' }),
	).toBeOnTheScreen()
})

it('offers every fixed filter while the counts are unknown', async () => {
	await renderSheet({ ...headphones, counts: null })

	expect(toggle(f.inStockOnly)).toBeOnTheScreen()
	expect(toggle(f.ptaApprovedOnly)).toBeOnTheScreen()
	expect(heading(f.condition)).toBeOnTheScreen()
	expect(heading(f.rating)).toBeOnTheScreen()
})
