import { z } from 'zod'

import { appConfig } from '@/config/app'
import { minorUnitsSchema } from '@/lib/schemas/minorUnits'
import { Constants } from '@/lib/supabase/database.types'

import type { ProductListFilters, ProductSort } from '../types'

const enums = Constants.public.Enums

export const slugSchema = z
	.string()
	.min(2)
	.max(140)
	.regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)

export const productConditionSchema = z.enum(enums.product_condition)
export const warrantyTypeSchema = z.enum(enums.warranty_type)
const conditionGradeSchema = z.enum(['A', 'B', 'C'])
const ptaStatusSchema = z.enum(enums.pta_status)
const specDataTypeSchema = z.enum(enums.spec_data_type)
const stockAvailabilitySchema = z.enum(enums.stock_availability)

export const PRODUCT_SORTS = [
	'relevance',
	'popular',
	'newest',
	'price_asc',
	'price_desc',
	'rating',
] as const satisfies readonly ProductSort[]
export const productSortSchema = z.enum(PRODUCT_SORTS)

/** Relevance while searching, best selling while browsing. */
export function defaultSort(query: string | null): ProductSort {
	return query === null ? 'popular' : 'relevance'
}

/** Sorts that apply: relevance needs a query (the server rejects it otherwise). */
export function sortsFor(query: string | null): readonly ProductSort[] {
	return query === null ? PRODUCT_SORTS.filter((sort) => sort !== 'relevance') : PRODUCT_SORTS
}

/**
 * Search text as the app stores and sends it: spaces collapsed, trimmed, capped. Null when
 * nothing is left, so an empty search is never a query.
 */
export function normalizeSearchQuery(value: string | null | undefined): string | null {
	const normalized = (value ?? '')
		.replace(/\s+/g, ' ')
		.trim()
		.slice(0, appConfig.search.maxQueryLength)
		.trim()
	return normalized === '' ? null : normalized
}

export const RATING_FILTERS = [4, 3] as const

// Server payloads (jsonb), validated at the service boundary.

const productImageRowSchema = z.object({
	storage_key: z.string().min(1).max(200),
	width: z.number().int().positive(),
	height: z.number().int().positive(),
	alt_text: z.string().min(1).max(200),
	placeholder_color: z
		.string()
		.regex(/^#[0-9A-F]{6}$/)
		.nullable(),
})

export const productCardRowSchema = z.object({
	id: z.uuid(),
	slug: slugSchema,
	title: z.string().min(1).max(200),
	brand: z.string().min(1).nullable(),
	price_minor: minorUnitsSchema.positive(),
	compare_at_minor: minorUnitsSchema.positive().nullable(),
	currency: z.literal('PKR'),
	in_stock: z.boolean(),
	rating_avg: z.number().min(0).max(5),
	rating_count: z.number().int().nonnegative(),
	condition: productConditionSchema,
	condition_grade: conditionGradeSchema.nullable(),
	warranty_type: warrantyTypeSchema,
	warranty_months: z.number().int().min(0).max(60),
	pta_status: ptaStatusSchema,
	image: productImageRowSchema.nullable(),
})
export type ProductCardRow = z.infer<typeof productCardRowSchema>
export type ProductImageRow = z.infer<typeof productImageRowSchema>

const railSchema = z.array(productCardRowSchema).max(appConfig.pagination.maxPageSize)

export const homeFeedRowSchema = z.object({
	deals: railSchema,
	popular: railSchema,
	new_arrivals: railSchema,
})

export const storeRefRowSchema = z.object({ id: z.uuid(), name: z.string().min(1) })
const categoryRefRowSchema = z.object({ id: z.uuid(), slug: slugSchema, name: z.string().min(1) })
export const cityRefRowSchema = z.object({
	id: z.uuid(),
	name: z.string().min(1).max(60),
	province: z.string().min(1).max(60),
})

const productVariantRowSchema = z.object({
	id: z.uuid(),
	option_values: z.array(z.string().min(1).max(60)).max(3),
	price_minor: minorUnitsSchema.positive(),
	compare_at_minor: minorUnitsSchema.positive().nullable(),
	currency: z.literal('PKR'),
	availability: stockAvailabilitySchema,
	low_stock_count: z.number().int().min(1).max(5).nullable(),
	max_per_order: z.number().int().min(1).max(10),
	position: z.number().int().nonnegative(),
})
export type ProductVariantRow = z.infer<typeof productVariantRowSchema>

const specEntryRowSchema = z.object({
	key: z.string().min(1),
	label: z.string().min(1),
	unit: z.string().min(1).nullable(),
	data_type: specDataTypeSchema,
	values: z.array(z.string().min(1)).min(1),
	position: z.number().int().nonnegative(),
})

/** `get_product` returns null for anything not listed, so "not found" is a value, not an error. */
export const productDetailRowSchema = z
	.object({
		id: z.uuid(),
		slug: slugSchema,
		title: z.string().min(1).max(200),
		description: z.string().max(5000).nullable(),
		brand: z.object({ slug: slugSchema, name: z.string().min(1) }).nullable(),
		path: z.array(categoryRefRowSchema).max(3),
		store: z.object({
			id: z.uuid(),
			name: z.string().min(1),
			slug: slugSchema,
			city: cityRefRowSchema.nullable(),
		}),
		images: z.array(productImageRowSchema.extend({ variant_id: z.uuid().nullable() })).max(20),
		option_names: z.array(z.string().min(1).max(60)).max(3),
		variants: z.array(productVariantRowSchema),
		specs: z.array(
			z.object({
				group_key: z.string().regex(/^[a-z][a-z_]{0,31}$/),
				attributes: z.array(specEntryRowSchema).min(1),
			}),
		),
		rating_avg: z.number().min(0).max(5),
		rating_count: z.number().int().nonnegative(),
		sold_count: z.number().int().nonnegative(),
		condition: productConditionSchema,
		condition_grade: conditionGradeSchema.nullable(),
		warranty_type: warrantyTypeSchema,
		warranty_months: z.number().int().min(0).max(60),
		pta_status: ptaStatusSchema,
		similar: railSchema,
	})
	// The server guarantees one value per option; a mismatch would make variant selection lie.
	.refine((row) =>
		row.variants.every((variant) => variant.option_values.length === row.option_names.length),
	)
	.nullable()
export type ProductDetailRow = NonNullable<z.infer<typeof productDetailRowSchema>>

export const searchSuggestionsRowSchema = z.object({
	queries: z.array(z.string().min(1).max(200)).max(8),
	category: z.object({ slug: slugSchema, name: z.string().min(1) }).nullable(),
	products: z.array(productCardRowSchema).max(5),
})

export const searchCorrectionRowSchema = z.string().min(1).max(200).nullable()

export const productCardsRowSchema = z
	.array(productCardRowSchema)
	.max(appConfig.pagination.maxPageSize)

export const deliveryEstimateRowSchema = z
	.object({
		city: cityRefRowSchema,
		min_date: z.iso.date(),
		max_date: z.iso.date(),
		fee_minor: minorUnitsSchema,
		free_over_minor: minorUnitsSchema.positive().nullable(),
		currency: z.literal('PKR'),
		cod_available: z.boolean(),
	})
	// ISO dates compare correctly as strings.
	.refine((row) => row.min_date <= row.max_date)
	.nullable()

const facetCountSchema = z.number().int().nonnegative()

/** `count_products`: matches for a listing's filters. */
export const productCountSchema = facetCountSchema

export const catalogFacetsRowSchema = z.object({
	product_count: facetCountSchema,
	price: z.object({
		min_minor: minorUnitsSchema.nullable(),
		max_minor: minorUnitsSchema.nullable(),
	}),
	// Optional together: a database without these counts must not break every filter.
	in_stock_count: facetCountSchema.optional(),
	pta_approved_count: facetCountSchema.optional(),
	conditions: z
		.array(z.object({ value: productConditionSchema, count: facetCountSchema }))
		.optional(),
	warranties: z.array(z.object({ value: warrantyTypeSchema, count: facetCountSchema })).optional(),
	ratings: z
		.array(z.object({ min: z.number().int().min(1).max(5), count: facetCountSchema }))
		.optional(),
	brands: z.array(z.object({ slug: slugSchema, name: z.string().min(1), count: facetCountSchema })),
	specs: z.array(
		z.object({
			key: z.string().min(1),
			label: z.string().min(1),
			unit: z.string().min(1).nullable(),
			data_type: specDataTypeSchema,
			values: z.array(z.object({ value: z.string().min(1), count: facetCountSchema })),
		}),
	),
})

// Filters ⇄ route params. Params are untrusted: invalid values are dropped, never sent.

type RouteParams = Record<string, string | string[] | undefined>

const SPEC_PARAM_PREFIX = 'spec_'
const specKeySchema = z.string().regex(/^[a-z][a-z0-9_]{1,40}$/)
const specValueSchema = z.string().min(1).max(60)
/** Whole rupees, up to Rs 999,999,999. */
export const MAX_RUPEE_DIGITS = 9
const RUPEES_PATTERN = new RegExp(`^\\d{1,${MAX_RUPEE_DIGITS}}$`)
const MINOR_PER_RUPEE = 100

/** The first value of a route param (Expo Router gives an array for a repeated key). */
export function firstParam(value: string | string[] | undefined): string | undefined {
	return Array.isArray(value) ? value[0] : value
}

const photoIndexSchema = z.coerce.number().int().min(0).max(appConfig.catalog.maxPhotoIndex)

/** A zero-based photo position route param; the first photo when absent or malformed. */
export function parsePhotoIndexParam(value: string | string[] | undefined): number {
	const parsed = photoIndexSchema.safeParse(firstParam(value))
	return parsed.success ? parsed.data : 0
}

/** A slug route param, or null when absent or malformed. */
export function parseSlugParam(value: string | string[] | undefined): string | null {
	const parsed = slugSchema.safeParse(firstParam(value))
	return parsed.success ? parsed.data : null
}

function listParam(value: string | string[] | undefined): string[] {
	return (firstParam(value) ?? '')
		.split(',')
		.map((part) => part.trim())
		.filter(Boolean)
}

function sortedUnique<T extends string>(values: readonly T[]): T[] {
	return [...new Set(values)].sort()
}

function validValues<S extends z.ZodType<string>>(schema: S, values: string[]): z.output<S>[] {
	return values.flatMap((value) => {
		const parsed = schema.safeParse(value)
		return parsed.success ? [parsed.data] : []
	})
}

/** Whole rupees as typed or linked ("150000") to minor units, or null when not a valid amount. */
export function rupeesToMinor(value: string | undefined): number | null {
	if (value === undefined || !RUPEES_PATTERN.test(value)) return null
	return Number(value) * MINOR_PER_RUPEE
}

export function minorToRupees(minor: number): string {
	return String(Math.floor(minor / MINOR_PER_RUPEE))
}

/** No filters; a search keeps its words (and their exactness), only the refinements go. */
export function emptyFilters(
	categorySlug: string | null,
	query: string | null = null,
	exactQuery = false,
): ProductListFilters {
	return {
		categorySlug,
		query,
		exactQuery: query !== null && exactQuery,
		sort: defaultSort(query),
		brands: [],
		minPriceMinor: null,
		maxPriceMinor: null,
		inStockOnly: false,
		ptaApprovedOnly: false,
		minRating: null,
		conditions: [],
		warrantyTypes: [],
		specs: {},
	}
}

/** A price range with its ends in order, whichever way round they were entered. */
export function orderedPriceRange(
	min: number | null,
	max: number | null,
): { minPriceMinor: number | null; maxPriceMinor: number | null } {
	return min !== null && max !== null && min > max
		? { minPriceMinor: max, maxPriceMinor: min }
		: { minPriceMinor: min, maxPriceMinor: max }
}

export function filtersFromParams(
	categorySlug: string | null,
	params: RouteParams,
): ProductListFilters {
	const { minPriceMinor, maxPriceMinor } = orderedPriceRange(
		rupeesToMinor(firstParam(params.min)),
		rupeesToMinor(firstParam(params.max)),
	)

	const query = normalizeSearchQuery(firstParam(params.q))
	const requestedSort = productSortSchema.safeParse(firstParam(params.sort))
	const sort =
		requestedSort.success && sortsFor(query).includes(requestedSort.data)
			? requestedSort.data
			: defaultSort(query)

	const rating = Number(firstParam(params.rating))
	const specs: Record<string, string[]> = {}
	for (const [param, value] of Object.entries(params)) {
		if (!param.startsWith(SPEC_PARAM_PREFIX)) continue
		if (Object.keys(specs).length >= appConfig.catalog.maxSpecFilters) break
		const key = specKeySchema.safeParse(param.slice(SPEC_PARAM_PREFIX.length))
		const values = sortedUnique(validValues(specValueSchema, listParam(value))).slice(
			0,
			appConfig.catalog.maxValuesPerSpec,
		)
		if (key.success && values.length > 0) specs[key.data] = values
	}

	return {
		categorySlug,
		query,
		exactQuery: query !== null && firstParam(params.exact) === '1',
		sort,
		brands: sortedUnique(validValues(slugSchema, listParam(params.brands))).slice(
			0,
			appConfig.catalog.maxBrandFilters,
		),
		minPriceMinor,
		maxPriceMinor,
		inStockOnly: firstParam(params.stock) === '1',
		ptaApprovedOnly: firstParam(params.pta) === '1',
		minRating: (RATING_FILTERS as readonly number[]).includes(rating) ? rating : null,
		conditions: sortedUnique(validValues(productConditionSchema, listParam(params.condition))),
		warrantyTypes: sortedUnique(validValues(warrantyTypeSchema, listParam(params.warranty))),
		specs: Object.fromEntries(Object.entries(specs).sort(([a], [b]) => a.localeCompare(b))),
	}
}

/**
 * Route params for `filters`. Keys that `previous` set and `filters` no longer needs are
 * returned as `undefined`, which removes them when merged with `router.setParams`.
 */
export function filtersToParams(
	filters: ProductListFilters,
	previous: ProductListFilters,
): Record<string, string | undefined> {
	const joined = (values: readonly string[]) => (values.length > 0 ? values.join(',') : undefined)
	const params: Record<string, string | undefined> = {
		q: filters.query ?? undefined,
		exact: filters.exactQuery ? '1' : undefined,
		sort: filters.sort === defaultSort(filters.query) ? undefined : filters.sort,
		brands: joined(filters.brands),
		min: filters.minPriceMinor === null ? undefined : minorToRupees(filters.minPriceMinor),
		max: filters.maxPriceMinor === null ? undefined : minorToRupees(filters.maxPriceMinor),
		stock: filters.inStockOnly ? '1' : undefined,
		pta: filters.ptaApprovedOnly ? '1' : undefined,
		rating: filters.minRating === null ? undefined : String(filters.minRating),
		condition: joined(filters.conditions),
		warranty: joined(filters.warrantyTypes),
	}
	for (const key of Object.keys(previous.specs)) params[`${SPEC_PARAM_PREFIX}${key}`] = undefined
	for (const [key, values] of Object.entries(filters.specs)) {
		params[`${SPEC_PARAM_PREFIX}${key}`] = joined(values)
	}
	return params
}
