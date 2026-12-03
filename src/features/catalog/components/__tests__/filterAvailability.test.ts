import {
	offeredFixedOptions,
	offeredOptions,
	offersPrice,
	offersSwitch,
} from '../filterAvailability'

const option = (value: string, count: number) => ({ value, label: value, count })

describe('offeredOptions', () => {
	it('offers the values some matches have when picking one narrows the list', () => {
		const options = [option('Sony', 4), option('JBL', 6), option('Apple', 0)]
		expect(offeredOptions(options, 10, []).map((o) => o.value)).toEqual(['Sony', 'JBL'])
	})

	it('offers nothing when every match shares the one value', () => {
		expect(offeredOptions([option('Sony', 10)], 10, [])).toEqual([])
	})

	it('keeps a selected value so it can be cleared, even with no matches', () => {
		const options = [option('Sony', 10), option('Apple', 0)]
		expect(offeredOptions(options, 10, ['Apple']).map((o) => o.value)).toEqual(['Apple'])
	})
})

describe('offersSwitch', () => {
	it.each([
		[0, 10, false, false],
		[10, 10, false, false],
		[4, 10, false, true],
		[0, 10, true, true],
	])('count %i of %i, on: %s → %s', (count, total, on, expected) => {
		expect(offersSwitch(count, total, on)).toBe(expected)
	})
})

describe('offersPrice', () => {
	const facets = (minMinor: number, maxMinor: number) => ({
		productCount: 2,
		price: { minMinor, maxMinor },
		counts: null,
		brands: [],
		specs: [],
	})

	it('offers a price range only when prices differ or one was typed', () => {
		expect(offersPrice(facets(100, 900), false)).toBe(true)
		expect(offersPrice(facets(500, 500), false)).toBe(false)
		expect(offersPrice(facets(500, 500), true)).toBe(true)
		expect(offersPrice(undefined, false)).toBe(true)
	})
})

describe('offeredFixedOptions', () => {
	it('keeps the fixed order and drops values without matches', () => {
		const counts = [
			{ value: 'used', count: 2 },
			{ value: 'new', count: 8 },
		]
		expect(offeredFixedOptions(['new', 'open_box', 'used'], counts, 10, [])).toEqual([
			{ value: 'new', count: 8 },
			{ value: 'used', count: 2 },
		])
	})

	it('offers the whole list without counts while the counts are unknown', () => {
		expect(offeredFixedOptions(['new', 'used'], undefined, 10, [])).toEqual([
			{ value: 'new', count: null },
			{ value: 'used', count: null },
		])
	})
})
