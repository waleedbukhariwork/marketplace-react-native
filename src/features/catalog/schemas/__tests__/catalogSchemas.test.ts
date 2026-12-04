import { appConfig } from '@/config/app'

import {
	emptyFilters,
	filtersFromParams,
	filtersToParams,
	normalizeSearchQuery,
	parseSlugParam,
	rupeesToMinor,
} from '../catalogSchemas'

describe('rupeesToMinor', () => {
	it.each([
		['150000', 15000000],
		['0', 0],
		['999999999', 99999999900],
	])('reads %s rupees', (input, minor) => {
		expect(rupeesToMinor(input)).toBe(minor)
	})

	it.each(['', '1.5', '-5', '1e3', ' 5', '1000000000', 'abc', undefined])('rejects %p', (input) => {
		expect(rupeesToMinor(input)).toBeNull()
	})
})

describe('filtersFromParams', () => {
	it('reads every filter from the route', () => {
		const filters = filtersFromParams('phones', {
			q: '  galaxy   a56 ',
			exact: '1',
			sort: 'price_asc',
			brands: 'samsung,apple',
			min: '20000',
			max: '90000',
			stock: '1',
			pta: '1',
			rating: '4',
			condition: 'new',
			warranty: 'brand_official',
			spec_ram_gb: '8,12',
		})

		expect(filters).toEqual({
			categorySlug: 'phones',
			query: 'galaxy a56',
			exactQuery: true,
			sort: 'price_asc',
			brands: ['apple', 'samsung'],
			minPriceMinor: 2000000,
			maxPriceMinor: 9000000,
			inStockOnly: true,
			ptaApprovedOnly: true,
			minRating: 4,
			conditions: ['new'],
			warrantyTypes: ['brand_official'],
			specs: { ram_gb: ['12', '8'] },
		})
	})

	it('keeps valid values and drops invalid or hostile ones', () => {
		const filters = filtersFromParams(null, {
			brands: "samsung,'; drop table products;--,Apple",
			min: '-1',
			rating: '5',
			condition: 'stolen',
			warranty: 'forever',
			sort: 'relevance',
			exact: '1',
			'spec_Bad-Key': '1',
			spec_ok: '',
		})

		expect(filters).toEqual({ ...emptyFilters(null), brands: ['samsung'] })
	})

	it('swaps a minimum above the maximum', () => {
		const filters = filtersFromParams(null, { min: '90000', max: '20000' })

		expect([filters.minPriceMinor, filters.maxPriceMinor]).toEqual([2000000, 9000000])
	})

	it('caps the number of brands, specs and values per spec', () => {
		const many = (count: number, prefix: string) =>
			Array.from({ length: count }, (_, index) => `${prefix}${String(index).padStart(2, '0')}`)
		const params: Record<string, string> = {
			brands: many(appConfig.catalog.maxBrandFilters + 5, 'brand-').join(','),
		}
		for (const key of many(appConfig.catalog.maxSpecFilters + 5, 'spec_key')) {
			params[key] = many(appConfig.catalog.maxValuesPerSpec + 5, 'v').join(',')
		}

		const filters = filtersFromParams(null, params)

		expect(filters.brands).toHaveLength(appConfig.catalog.maxBrandFilters)
		expect(Object.keys(filters.specs)).toHaveLength(appConfig.catalog.maxSpecFilters)
		for (const values of Object.values(filters.specs)) {
			expect(values).toHaveLength(appConfig.catalog.maxValuesPerSpec)
		}
	})

	it('offers relevance only while searching', () => {
		expect(filtersFromParams(null, { q: 'tv', sort: 'relevance' }).sort).toBe('relevance')
		expect(filtersFromParams(null, { sort: 'relevance' }).sort).toBe('popular')
	})
})

describe('filtersToParams', () => {
	it('round-trips through the route', () => {
		const filters = {
			...emptyFilters('laptops', 'rtx 4050'),
			sort: 'price_desc' as const,
			brands: ['asus', 'msi'],
			minPriceMinor: 15000000,
			maxPriceMinor: null,
			inStockOnly: true,
			minRating: 3,
			specs: { ram_gb: ['16', '32'] },
		}

		const params = filtersToParams(filters, emptyFilters('laptops'))
		const defined = Object.fromEntries(
			Object.entries(params).filter(([, value]) => value !== undefined),
		)

		expect(filtersFromParams('laptops', defined)).toEqual(filters)
	})

	it('removes params the previous filters set and the new ones no longer need', () => {
		const previous = { ...emptyFilters(null), specs: { ram_gb: ['8'] }, inStockOnly: true }

		const params = filtersToParams(emptyFilters(null), previous)

		expect(params).toHaveProperty('spec_ram_gb', undefined)
		expect(params.stock).toBeUndefined()
		expect(params.sort).toBeUndefined()
	})
})

describe('normalizeSearchQuery', () => {
	it('collapses spaces, trims and caps the text', () => {
		expect(normalizeSearchQuery('  iphone \n 16  ')).toBe('iphone 16')
		expect(normalizeSearchQuery('a'.repeat(500))).toHaveLength(appConfig.search.maxQueryLength)
	})

	it('treats blank text as no query', () => {
		expect(normalizeSearchQuery('   ')).toBeNull()
		expect(normalizeSearchQuery(undefined)).toBeNull()
	})
})

describe('parseSlugParam', () => {
	it('accepts a slug from the first value only', () => {
		expect(parseSlugParam('galaxy-a56')).toBe('galaxy-a56')
		expect(parseSlugParam(['phones', 'tvs'])).toBe('phones')
	})

	it.each([undefined, '', 'Bad Slug', '../admin', 'a'])('rejects %p', (value) => {
		expect(parseSlugParam(value)).toBeNull()
	})
})
