import { appConfig } from '@/config/app'
import { copy, formatMessage, formatMoney } from '@/i18n'

import type { CatalogFacets, ProductListFilters, SpecFacet } from '../types'

const f = copy.catalog.filters

/** Display text for a spec value: units for numbers, Yes/No for booleans. */
export function specValueLabel(spec: Pick<SpecFacet, 'dataType' | 'unit'>, value: string): string {
	if (spec.dataType === 'boolean') return value === 'true' ? f.yes : f.no
	if (spec.dataType === 'number' && spec.unit)
		return formatMessage(f.specNumber, { value, unit: spec.unit })
	return value
}

export interface AppliedFilter {
	key: string
	label: string
	/** The filters with only this one removed. */
	without: () => ProductListFilters
}

/**
 * One removable chip per applied value. Names come from the facets when loaded; until then
 * the raw value is shown, so chips never wait on a second request.
 */
export function appliedFilters(
	filters: ProductListFilters,
	facets: CatalogFacets | undefined,
): AppliedFilter[] {
	const chips: AppliedFilter[] = []

	for (const brand of filters.brands) {
		chips.push({
			key: `brand:${brand}`,
			label: facets?.brands.find((option) => option.value === brand)?.label ?? brand,
			without: () => ({ ...filters, brands: filters.brands.filter((value) => value !== brand) }),
		})
	}

	const { minPriceMinor: min, maxPriceMinor: max } = filters
	const money = (minor: number) => formatMoney(minor, appConfig.catalog.currency)
	if (min !== null || max !== null) {
		chips.push({
			key: 'price',
			label:
				min !== null && max !== null
					? formatMessage(f.chipPriceRange, { min: money(min), max: money(max) })
					: min !== null
						? formatMessage(f.chipPriceFrom, { min: money(min) })
						: formatMessage(f.chipPriceTo, { max: money(max ?? 0) }),
			without: () => ({ ...filters, minPriceMinor: null, maxPriceMinor: null }),
		})
	}

	if (filters.inStockOnly) {
		chips.push({
			key: 'stock',
			label: f.inStockOnly,
			without: () => ({ ...filters, inStockOnly: false }),
		})
	}
	if (filters.ptaApprovedOnly) {
		chips.push({
			key: 'pta',
			label: f.ptaApprovedOnly,
			without: () => ({ ...filters, ptaApprovedOnly: false }),
		})
	}
	if (filters.minRating !== null) {
		chips.push({
			key: 'rating',
			label: formatMessage(f.ratingAtLeast, { rating: filters.minRating }),
			without: () => ({ ...filters, minRating: null }),
		})
	}
	for (const condition of filters.conditions) {
		chips.push({
			key: `condition:${condition}`,
			label: copy.catalog.condition[condition],
			without: () => ({
				...filters,
				conditions: filters.conditions.filter((value) => value !== condition),
			}),
		})
	}
	for (const warranty of filters.warrantyTypes) {
		chips.push({
			key: `warranty:${warranty}`,
			label: copy.catalog.warranty[warranty],
			without: () => ({
				...filters,
				warrantyTypes: filters.warrantyTypes.filter((value) => value !== warranty),
			}),
		})
	}
	for (const [key, values] of Object.entries(filters.specs)) {
		const spec = facets?.specs.find((candidate) => candidate.key === key)
		for (const value of values) {
			chips.push({
				key: `spec:${key}:${value}`,
				label: spec
					? formatMessage(f.chipSpec, { label: spec.label, value: specValueLabel(spec, value) })
					: value,
				without: () => {
					const remaining = values.filter((candidate) => candidate !== value)
					const specs = { ...filters.specs }
					if (remaining.length > 0) specs[key] = remaining
					else delete specs[key]
					return { ...filters, specs }
				},
			})
		}
	}
	return chips
}
