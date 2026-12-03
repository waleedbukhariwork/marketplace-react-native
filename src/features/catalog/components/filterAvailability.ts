import type { CatalogFacets, FacetCount } from '../types'

/**
 * Options worth offering: those some match has, and only when picking one would narrow the list
 * (a value every match shares filters nothing). Selected options always stay, so they can be cleared.
 */
export function offeredOptions<T extends FacetCount<unknown>>(
	options: readonly T[],
	total: number,
	selected: readonly T['value'][],
): T[] {
	const narrows = options.some((option) => option.count > 0 && option.count < total)
	return options.filter(
		(option) => selected.includes(option.value) || (narrows && option.count > 0),
	)
}

/** A yes/no filter is worth offering when it keeps some matches but not all, or while it is on. */
export function offersSwitch(count: number, total: number, on: boolean): boolean {
	return on || (count > 0 && count < total)
}

/** Prices to choose between, or a range the buyer already typed. */
export function offersPrice(facets: CatalogFacets | undefined, hasEntry: boolean): boolean {
	if (hasEntry || !facets) return true
	return facets.price !== null && facets.price.minMinor < facets.price.maxMinor
}

/**
 * A fixed list (conditions, warranties, ratings) narrowed by `counts` in its own order; the whole list,
 * without counts, while the counts are unknown.
 */
export function offeredFixedOptions<V>(
	values: readonly V[],
	counts: readonly FacetCount<V>[] | undefined,
	total: number,
	selected: readonly V[],
): { value: V; count: number | null }[] {
	if (!counts) return values.map((value) => ({ value, count: null }))
	const withCounts = values.map((value) => ({
		value,
		count: counts.find((entry) => entry.value === value)?.count ?? 0,
	}))
	return offeredOptions(withCounts, total, selected)
}
