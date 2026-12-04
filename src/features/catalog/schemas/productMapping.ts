import { appConfig } from '@/config/app'

import type { ProductCardRow, ProductImageRow } from './catalogSchemas'
import type { ImageSource, ProductCard, ProductImage } from '../types'

/** Builds a public URL for a Storage path; services pass `productImageUrl`. */
export type ImageUrlBuilder = (path: string) => string

/*
 * The one mapping from server product rows to app types, shared by every service that returns
 * product cards (catalog, search, wishlist). Pure: the URL builder is passed in.
 */

/** Every pre-rendered width of one stored image. */
export function imageSources(
	storageKey: string,
	aspectRatio: number,
	imageUrl: ImageUrlBuilder,
): ImageSource[] {
	return appConfig.images.renditionWidths.map((width) => ({
		uri: imageUrl(`${storageKey}/${width}.webp`),
		width,
		height: Math.round(width / aspectRatio),
	}))
}

export function toProductImage(row: ProductImageRow, imageUrl: ImageUrlBuilder): ProductImage {
	const aspectRatio = row.width / row.height
	return {
		sources: imageSources(row.storage_key, aspectRatio, imageUrl),
		alt: row.alt_text,
		placeholderColor: row.placeholder_color,
		aspectRatio,
	}
}

export function toProductCard(row: ProductCardRow, imageUrl: ImageUrlBuilder): ProductCard {
	return {
		id: row.id,
		slug: row.slug,
		title: row.title,
		brand: row.brand,
		price: {
			amountMinor: row.price_minor,
			compareAtMinor: row.compare_at_minor,
			currency: row.currency,
		},
		inStock: row.in_stock,
		rating: { average: row.rating_avg, count: row.rating_count },
		condition: row.condition,
		conditionGrade: row.condition_grade,
		warranty: { type: row.warranty_type, months: row.warranty_months },
		ptaStatus: row.pta_status,
		image: row.image ? toProductImage(row.image, imageUrl) : null,
	}
}
