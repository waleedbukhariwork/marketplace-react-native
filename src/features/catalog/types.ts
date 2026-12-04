import type { CurrencyCode } from '@/i18n'
import type { Database } from '@/lib/supabase/database.types'

type Enums = Database['public']['Enums']

export type ProductCondition = Enums['product_condition']
export type WarrantyType = Enums['warranty_type']
export type PtaStatus = Enums['pta_status']
export type SpecDataType = Enums['spec_data_type']
export type StockAvailability = Enums['stock_availability']
/** `relevance` exists only while searching. */
export type ConditionGrade = 'A' | 'B' | 'C'

// Mirrors `RemoteImageSource`: feature types sit below components, so they cannot import it.
export interface ImageSource {
	uri: string
	width: number
	height: number
}

export type ProductSort = 'relevance' | 'popular' | 'newest' | 'price_asc' | 'price_desc' | 'rating'

export interface ProductImage {
	/** One entry per pre-rendered width; the image view picks the best fit for its size. */
	sources: ImageSource[]
	alt: string
	placeholderColor: string | null
	aspectRatio: number
}

export interface Money {
	amountMinor: number
	compareAtMinor: number | null
	currency: CurrencyCode
}

export interface ProductCard {
	id: string
	slug: string
	title: string
	brand: string | null
	price: Money
	inStock: boolean
	rating: { average: number; count: number }
	condition: ProductCondition
	conditionGrade: ConditionGrade | null
	warranty: { type: WarrantyType; months: number }
	ptaStatus: PtaStatus
	image: ProductImage | null
}

export interface Category {
	id: string
	parentId: string | null
	slug: string
	name: string
	iconKey: string
	depth: number
	children: Category[]
}

export interface HomeFeed {
	deals: ProductCard[]
	popular: ProductCard[]
	newArrivals: ProductCard[]
}

export interface FacetOption {
	value: string
	label: string
	count: number
}

export interface SpecFacet {
	key: string
	label: string
	unit: string | null
	dataType: SpecDataType
	options: FacetOption[]
}

export interface FacetCount<T> {
	value: T
	count: number
}

/** Matches in the scope for each fixed filter, from the same tests `list_products` applies. */
export interface FilterCounts {
	inStock: number
	ptaApproved: number
	conditions: FacetCount<ProductCondition>[]
	warranties: FacetCount<WarrantyType>[]
	/** Matches rated at least `value` whole stars. */
	ratings: FacetCount<number>[]
}

export interface CatalogFacets {
	productCount: number
	price: { minMinor: number; maxMinor: number } | null
	/** Null when the server does not report them: every fixed filter is then offered. */
	counts: FilterCounts | null
	brands: FacetOption[]
	specs: SpecFacet[]
}

/** Normalised: arrays sorted and de-duplicated, so equal filters produce equal query keys. */
export interface ProductListFilters {
	categorySlug: string | null
	/** Normalised search text, or null when browsing. */
	query: string | null
	/** The buyer chose "Search instead for …": search their words without typo correction. */
	exactQuery: boolean
	sort: ProductSort
	brands: string[]
	minPriceMinor: number | null
	maxPriceMinor: number | null
	inStockOnly: boolean
	ptaApprovedOnly: boolean
	minRating: number | null
	conditions: ProductCondition[]
	warrantyTypes: WarrantyType[]
	specs: Record<string, string[]>
}

export interface CategoryRef {
	id: string
	slug: string
	name: string
}

export interface CityRef {
	id: string
	name: string
	province: string
}

export interface ProductVariant {
	id: string
	/** One value per `ProductDetail.optionNames` entry, in the same order. */
	optionValues: string[]
	price: Money
	availability: StockAvailability
	/** Set only while 1–5 units are left. */
	lowStockCount: number | null
	maxPerOrder: number
	position: number
}

export interface SpecEntry {
	key: string
	label: string
	unit: string | null
	dataType: SpecDataType
	/** Raw values (several when the product comes in more than one, e.g. 8 and 12 GB of RAM). */
	values: string[]
	/** Position in the category's spec template; lower is more important. */
	position: number
}

export interface SpecGroup {
	key: string
	specs: SpecEntry[]
}

export interface ProductDetail {
	id: string
	slug: string
	title: string
	description: string | null
	brand: { slug: string; name: string } | null
	/** Root first, the product's own category last. */
	categoryPath: CategoryRef[]
	store: { id: string; name: string; slug: string; city: CityRef | null }
	/** `variantId` is null for photos of the whole product. */
	images: (ProductImage & { variantId: string | null })[]
	optionNames: string[]
	/** Active variants in display order. A listed product always has at least one. */
	variants: ProductVariant[]
	specGroups: SpecGroup[]
	rating: { average: number; count: number }
	soldCount: number
	condition: ProductCondition
	conditionGrade: ConditionGrade | null
	warranty: { type: WarrantyType; months: number }
	ptaStatus: PtaStatus
	similar: ProductCard[]
}

export interface City extends CityRef {
	codAvailable: boolean
}

export interface DeliveryEstimate {
	city: CityRef
	/** Calendar dates (YYYY-MM-DD) in Pakistan time, computed by the server. */
	earliestDate: string
	latestDate: string
	feeMinor: number
	freeOverMinor: number | null
	currency: CurrencyCode
	codAvailable: boolean
}

export interface SearchSuggestions {
	/** Completions (product titles), best first. */
	queries: string[]
	/** The category most matches are in, offered as a scoped search. */
	category: Pick<CategoryRef, 'slug' | 'name'> | null
	products: ProductCard[]
}
