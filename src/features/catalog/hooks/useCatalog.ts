import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query'

import { appConfig } from '@/config/app'
import { queryKeys } from '@/lib/query/queryKeys'
import { usePaginatedQuery, type PaginatedQuery } from '@/lib/query/usePaginatedQuery'
import { useRefetchOnFocus } from '@/lib/query/useRefetchOnFocus'

import {
	getCatalogFacets,
	getHomeFeed,
	getProduct,
	getProductCards,
	listCategories,
	listProducts,
	type FacetScope,
	countProducts,
} from '../services/catalogService'
import type { Category, ProductCard, ProductListFilters } from '../types'

const productKey = (product: ProductCard) => product.id

export function useHomeFeed() {
	return useQuery({
		queryKey: queryKeys.catalog.home,
		queryFn: ({ signal }) => getHomeFeed(signal),
		staleTime: appConfig.catalog.homeStaleTimeMs,
	})
}

const categoriesQuery = queryOptions({
	queryKey: queryKeys.catalog.categories,
	queryFn: ({ signal }) => listCategories(signal),
	staleTime: appConfig.catalog.categoriesStaleTimeMs,
})

export function useCategories() {
	return useQuery(categoriesQuery)
}

function findCategory(categories: readonly Category[], slug: string): Category | null {
	for (const category of categories) {
		if (category.slug === slug) return category
		const nested = findCategory(category.children, slug)
		if (nested) return nested
	}
	return null
}

/** A category from the cached tree; `null` once loaded if it does not exist (or is hidden). */
export function useCategory(slug: string | null) {
	return useQuery({
		...categoriesQuery,
		select: (categories) => (slug === null ? null : findCategory(categories, slug)),
	})
}

export function useProductList(filters: ProductListFilters): PaginatedQuery<ProductCard> {
	return usePaginatedQuery({
		queryKey: queryKeys.catalog.list(filters),
		fetchPage: (request) => listProducts(filters, request),
		getItemKey: productKey,
		staleTime: appConfig.catalog.listStaleTimeMs,
	})
}

/** How many products match the listing's filters; no data while a new set of filters counts. */
export function useProductCount(filters: ProductListFilters) {
	const { sort: _sort, ...counted } = filters
	return useQuery({
		queryKey: queryKeys.catalog.count(counted),
		queryFn: ({ signal }) => countProducts(filters, signal),
		staleTime: appConfig.catalog.listStaleTimeMs,
	})
}

export function useCatalogFacets({ categorySlug, query, exactQuery }: FacetScope) {
	const scope = { categorySlug, query, exactQuery }
	return useQuery({
		queryKey: queryKeys.catalog.facets(scope),
		queryFn: ({ signal }) => getCatalogFacets(scope, signal),
		staleTime: appConfig.catalog.facetsStaleTimeMs,
	})
}

/**
 * A product page. `data` is null once loaded if the product does not exist or stopped being
 * listed (including on a refetch), so the screen never keeps showing a withdrawn product.
 */
export function useProduct(slug: string | null) {
	const queryKey = queryKeys.catalog.product(slug ?? '')
	useRefetchOnFocus(queryKey, { enabled: slug !== null })
	return useQuery({
		queryKey,
		queryFn: ({ signal }) => (slug === null ? null : getProduct(slug, signal)),
		staleTime: appConfig.catalog.productStaleTimeMs,
		enabled: slug !== null,
	})
}

/** Current cards for a device-held list of product ids (recently viewed). */
export function useProductCards(ids: readonly string[]) {
	return useQuery({
		queryKey: queryKeys.catalog.cards(ids),
		queryFn: ({ signal }) => getProductCards(ids, signal),
		staleTime: appConfig.catalog.listStaleTimeMs,
		enabled: ids.length > 0,
		// The list changes on every product view; keep the previous rail until the new one arrives.
		placeholderData: keepPreviousData,
	})
}
