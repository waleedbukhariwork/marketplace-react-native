import { pageSchema, type Page, type PageRequest } from '@/lib/query/page'
import { supabase } from '@/lib/supabase/client'
import { unwrap, unwrapAs } from '@/lib/supabase/result'
import { productImageUrl } from '@/lib/supabase/storage'

import {
	catalogFacetsRowSchema,
	homeFeedRowSchema,
	productCardRowSchema,
	productCardsRowSchema,
	productCountSchema,
	productDetailRowSchema,
	type ProductCardRow,
	type ProductDetailRow,
	type ProductVariantRow,
} from '../schemas/catalogSchemas'
import { toProductCard as mapCard, toProductImage } from '../schemas/productMapping'
import type {
	CatalogFacets,
	Category,
	HomeFeed,
	ProductCard,
	ProductDetail,
	ProductListFilters,
	ProductVariant,
} from '../types'

const productPageSchema = pageSchema(productCardRowSchema)

export const toProductCard = (row: ProductCardRow): ProductCard => mapCard(row, productImageUrl)

export async function getHomeFeed(signal: AbortSignal): Promise<HomeFeed> {
	const row = unwrapAs(await supabase.rpc('catalog_home').abortSignal(signal), homeFeedRowSchema)
	return {
		deals: row.deals.map(toProductCard),
		popular: row.popular.map(toProductCard),
		newArrivals: row.new_arrivals.map(toProductCard),
	}
}

interface CategoryRow {
	id: string
	parent_id: string | null
	slug: string
	name: string
	icon_key: string
	depth: number
}

/** Rows arrive ordered by depth then position, so parents are always placed first. */
export function buildCategoryTree(rows: readonly CategoryRow[]): Category[] {
	const byId = new Map<string, Category>()
	const roots: Category[] = []
	for (const row of rows) {
		const category: Category = {
			id: row.id,
			parentId: row.parent_id,
			slug: row.slug,
			name: row.name,
			iconKey: row.icon_key,
			depth: row.depth,
			children: [],
		}
		if (row.parent_id === null) {
			roots.push(category)
			byId.set(row.id, category)
			continue
		}
		// A child whose parent is hidden (inactive) is hidden with it.
		const parent = byId.get(row.parent_id)
		if (!parent) continue
		parent.children.push(category)
		byId.set(row.id, category)
	}
	return roots
}

export async function listCategories(signal: AbortSignal): Promise<Category[]> {
	const rows = unwrap(
		await supabase
			.from('categories')
			.select('id, parent_id, slug, name, icon_key, depth')
			.order('depth')
			.order('position')
			.order('name')
			.abortSignal(signal),
	)
	return buildCategoryTree(rows ?? [])
}

export async function listProducts(
	filters: ProductListFilters,
	{ cursor, limit, signal }: PageRequest,
): Promise<Page<ProductCard>> {
	const hasSpecs = Object.keys(filters.specs).length > 0
	const page = unwrapAs(
		await supabase
			.rpc('list_products', {
				p_category_slug: filters.categorySlug ?? undefined,
				p_brand_slugs: filters.brands.length > 0 ? filters.brands : undefined,
				p_min_price_minor: filters.minPriceMinor ?? undefined,
				p_max_price_minor: filters.maxPriceMinor ?? undefined,
				p_in_stock_only: filters.inStockOnly,
				p_conditions: filters.conditions.length > 0 ? filters.conditions : undefined,
				p_warranty_types: filters.warrantyTypes.length > 0 ? filters.warrantyTypes : undefined,
				p_pta_approved_only: filters.ptaApprovedOnly,
				p_min_rating: filters.minRating ?? undefined,
				p_specs: hasSpecs ? filters.specs : undefined,
				p_query: filters.query ?? undefined,
				p_correct: !filters.exactQuery,
				p_sort: filters.sort,
				p_cursor: cursor ?? undefined,
				p_limit: limit,
			})
			.abortSignal(signal),
		productPageSchema,
	)
	return { items: page.items.map(toProductCard), nextCursor: page.nextCursor }
}

/** How many products match `filters` (sort aside); stops at 1001, shown as "1,000+". */
export async function countProducts(
	filters: ProductListFilters,
	signal: AbortSignal,
): Promise<number> {
	const hasSpecs = Object.keys(filters.specs).length > 0
	return unwrapAs(
		await supabase
			.rpc('count_products', {
				p_category_slug: filters.categorySlug ?? undefined,
				p_brand_slugs: filters.brands.length > 0 ? filters.brands : undefined,
				p_min_price_minor: filters.minPriceMinor ?? undefined,
				p_max_price_minor: filters.maxPriceMinor ?? undefined,
				p_in_stock_only: filters.inStockOnly,
				p_conditions: filters.conditions.length > 0 ? filters.conditions : undefined,
				p_warranty_types: filters.warrantyTypes.length > 0 ? filters.warrantyTypes : undefined,
				p_pta_approved_only: filters.ptaApprovedOnly,
				p_min_rating: filters.minRating ?? undefined,
				p_specs: hasSpecs ? filters.specs : undefined,
				p_query: filters.query ?? undefined,
				p_correct: !filters.exactQuery,
			})
			.abortSignal(signal),
		productCountSchema,
	)
}

/** The scope a listing is filtered within: the same one `listProducts` searches. */
export type FacetScope = Pick<ProductListFilters, 'categorySlug' | 'query' | 'exactQuery'>

export async function getCatalogFacets(
	{ categorySlug, query, exactQuery }: FacetScope,
	signal: AbortSignal,
): Promise<CatalogFacets> {
	const row = unwrapAs(
		await supabase
			.rpc('catalog_facets', {
				p_category_slug: categorySlug ?? undefined,
				p_query: query ?? undefined,
				p_correct: !exactQuery,
			})
			.abortSignal(signal),
		catalogFacetsRowSchema,
	)
	const { min_minor: minMinor, max_minor: maxMinor } = row.price
	return {
		productCount: row.product_count,
		price: minMinor !== null && maxMinor !== null ? { minMinor, maxMinor } : null,
		counts:
			row.in_stock_count !== undefined &&
			row.pta_approved_count !== undefined &&
			row.conditions &&
			row.warranties &&
			row.ratings
				? {
						inStock: row.in_stock_count,
						ptaApproved: row.pta_approved_count,
						conditions: row.conditions,
						warranties: row.warranties,
						ratings: row.ratings.map(({ min, count }) => ({ value: min, count })),
					}
				: null,
		brands: row.brands.map((brand) => ({
			value: brand.slug,
			label: brand.name,
			count: brand.count,
		})),
		specs: row.specs.map((spec) => ({
			key: spec.key,
			label: spec.label,
			unit: spec.unit,
			dataType: spec.data_type,
			options: spec.values.map((option) => ({
				value: option.value,
				label: option.value,
				count: option.count,
			})),
		})),
	}
}

function toProductVariant(row: ProductVariantRow): ProductVariant {
	return {
		id: row.id,
		optionValues: row.option_values,
		price: {
			amountMinor: row.price_minor,
			compareAtMinor: row.compare_at_minor,
			currency: row.currency,
		},
		availability: row.availability,
		lowStockCount: row.low_stock_count,
		maxPerOrder: row.max_per_order,
		position: row.position,
	}
}

function toProductDetail(row: ProductDetailRow): ProductDetail {
	return {
		id: row.id,
		slug: row.slug,
		title: row.title,
		description: row.description,
		brand: row.brand,
		categoryPath: row.path,
		store: row.store,
		images: row.images.map((image) => ({
			...toProductImage(image, productImageUrl),
			variantId: image.variant_id,
		})),
		optionNames: row.option_names,
		variants: row.variants.map(toProductVariant),
		specGroups: row.specs.map((group) => ({
			key: group.group_key,
			specs: group.attributes.map((spec) => ({
				key: spec.key,
				label: spec.label,
				unit: spec.unit,
				dataType: spec.data_type,
				values: spec.values,
				position: spec.position,
			})),
		})),
		rating: { average: row.rating_avg, count: row.rating_count },
		soldCount: row.sold_count,
		condition: row.condition,
		conditionGrade: row.condition_grade,
		warranty: { type: row.warranty_type, months: row.warranty_months },
		ptaStatus: row.pta_status,
		similar: row.similar.map(toProductCard),
	}
}

/** The listed product, or null when it does not exist or is no longer listed. */
export async function getProduct(slug: string, signal: AbortSignal): Promise<ProductDetail | null> {
	const row = unwrapAs(
		await supabase.rpc('get_product', { p_slug: slug }).abortSignal(signal),
		productDetailRowSchema,
	)
	return row ? toProductDetail(row) : null
}

/** Current cards for `ids`, in the same order; products no longer listed are left out. */
export async function getProductCards(
	ids: readonly string[],
	signal: AbortSignal,
): Promise<ProductCard[]> {
	if (ids.length === 0) return []
	const rows = unwrapAs(
		await supabase.rpc('product_cards', { p_ids: [...ids] }).abortSignal(signal),
		productCardsRowSchema,
	)
	return rows.map(toProductCard)
}
