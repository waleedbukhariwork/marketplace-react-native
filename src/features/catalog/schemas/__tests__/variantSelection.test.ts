import type { ProductDetail, ProductVariant } from '@/features/catalog/types'

import {
	chooseOption,
	describeOptions,
	galleryImages,
	parseVariantParam,
	resolveVariant,
} from '../variantSelection'

const variant = (
	id: string,
	optionValues: string[],
	amountMinor: number,
	availability: ProductVariant['availability'] = 'in_stock',
	position = 0,
): ProductVariant => ({
	id,
	optionValues,
	price: { amountMinor, compareAtMinor: null, currency: 'PKR' },
	availability,
	lowStockCount: null,
	maxPerOrder: 5,
	position,
})

// Memory × Colour; 12 GB comes only in Black, and 8 GB Blue is sold out.
const v8Black = variant('8-black', ['8 GB', 'Black'], 100, 'in_stock', 0)
const v8Blue = variant('8-blue', ['8 GB', 'Blue'], 90, 'out_of_stock', 1)
const v12Black = variant('12-black', ['12 GB', 'Black'], 150, 'in_stock', 2)
const variants = [v8Black, v8Blue, v12Black]
const ids = (list: readonly ProductVariant[]) => list.map((entry) => entry.id)

const image = (alt: string, variantId: string | null): ProductDetail['images'][number] => ({
	sources: [],
	alt,
	placeholderColor: null,
	aspectRatio: 1,
	variantId,
})

const images = [image('front', null), image('blue', 'blue'), image('black', 'black')]

describe('galleryImages', () => {
	it("puts the selected variant's photos first, keeping the rest in order", () => {
		expect(galleryImages(images, 'black').map((entry) => entry.alt)).toEqual([
			'black',
			'front',
			'blue',
		])
	})

	it('keeps the server order without a selection or without variant photos', () => {
		expect(galleryImages(images, null)).toBe(images)
		expect(galleryImages(images, 'white').map((entry) => entry.alt)).toEqual([
			'front',
			'blue',
			'black',
		])
	})
})

describe('resolveVariant', () => {
	it('keeps a requested variant that still exists', () => {
		expect(resolveVariant(variants, '12-black')).toBe(v12Black)
	})

	it('falls back to the best offer: in stock first, then cheapest', () => {
		expect(resolveVariant(variants, null)).toBe(v8Black)
		expect(resolveVariant(variants, 'gone')).toBe(v8Black)
	})

	it('is null without variants', () => {
		expect(resolveVariant([], null)).toBeNull()
	})
})

describe('parseVariantParam', () => {
	it('accepts only a uuid, from the first value', () => {
		const id = '3f2b8c1e-9a4d-4f6b-8c2e-1d5a7b9c0e12'
		expect(parseVariantParam(id)).toBe(id)
		expect(parseVariantParam([id, 'other'])).toBe(id)
		expect(parseVariantParam("1' or '1'='1")).toBeNull()
		expect(parseVariantParam(undefined)).toBeNull()
	})
})

describe('describeOptions', () => {
	it('marks each value against the other selected values', () => {
		const [memory, colour] = describeOptions(['Memory', 'Colour'], variants, v8Black)

		expect(memory?.choices).toEqual([
			{ value: '8 GB', selected: true, status: 'available' },
			{ value: '12 GB', selected: false, status: 'available' },
		])
		expect(colour?.choices).toEqual([
			{ value: 'Black', selected: true, status: 'available' },
			{ value: 'Blue', selected: false, status: 'out_of_stock' },
		])
	})

	it('marks a value not sold with the current choices as unavailable', () => {
		const [, colour] = describeOptions(['Memory', 'Colour'], variants, v12Black)

		expect(colour?.choices.find((choice) => choice.value === 'Blue')?.status).toBe('unavailable')
	})
})

describe('chooseOption', () => {
	it('keeps the other choices when that combination exists', () => {
		expect(chooseOption(variants, v8Black, 0, '12 GB')).toEqual({
			variant: v12Black,
			adjustedOthers: false,
		})
	})

	it('changes the other choices when the tapped value is not sold with them', () => {
		expect(chooseOption(variants, v12Black, 1, 'Blue')).toEqual({
			variant: v8Blue,
			adjustedOthers: true,
		})
	})

	it('prefers the variant keeping most choices, then the best offer', () => {
		const three = [
			variant('a', ['8 GB', 'Black', 'Wi-Fi'], 100),
			variant('b', ['12 GB', 'Blue', 'Wi-Fi'], 200),
			variant('c', ['12 GB', 'Blue', '5G'], 150),
		]
		const change = chooseOption(three, three[0] ?? null, 0, '12 GB')

		expect(change?.variant.id).toBe('b')
		expect(ids(three)).toEqual(['a', 'b', 'c'])
	})

	it('is null for a value no variant has', () => {
		expect(chooseOption(variants, v8Black, 0, '16 GB')).toBeNull()
	})
})
