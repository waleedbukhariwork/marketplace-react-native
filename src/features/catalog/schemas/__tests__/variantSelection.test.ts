import type { ProductDetail } from '@/features/catalog/types'

import { galleryImages } from '../variantSelection'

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
