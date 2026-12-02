import type { BadgeTone } from '@/components/ui'
import {
	copy,
	discountPercent,
	formatDecimal,
	formatInteger,
	formatMessage,
	formatMoney,
} from '@/i18n'

import { specValueLabel } from './filterLabels'
import type {
	DeliveryEstimate,
	ProductCard,
	ProductVariant,
	SpecEntry,
	SpecGroup,
	WarrantyType,
} from '../types'

const p = copy.catalog.product

export interface ProductBadge {
	label: string
	tone: BadgeTone
}

/** Trust signals in priority order: availability, warranty, PTA, then condition. */
export function productBadges(product: ProductCard): ProductBadge[] {
	const badges: ProductBadge[] = []
	if (!product.inStock) badges.push({ label: copy.catalog.badges.outOfStock, tone: 'danger' })
	if (product.warranty.type === 'brand_official') {
		badges.push({ label: copy.catalog.warranty.brand_official, tone: 'success' })
	}
	if (product.ptaStatus === 'approved') {
		badges.push({ label: copy.catalog.badges.ptaApproved, tone: 'primary' })
	}
	if (product.condition !== 'new') badges.push({ label: conditionLabel(product), tone: 'neutral' })
	return badges
}

export function conditionLabel(product: Pick<ProductCard, 'condition' | 'conditionGrade'>): string {
	if (product.condition === 'refurbished' && product.conditionGrade) {
		return formatMessage(copy.catalog.condition.refurbishedGrade, { grade: product.conditionGrade })
	}
	return copy.catalog.condition[product.condition]
}

export function ratingText(average: number): string {
	return formatDecimal(average, 1)
}

type Rating = ProductCard['rating']

/** "4.5 (1,234)" next to the star. */
export function ratingSummaryText({ average, count }: Rating): string {
	return formatMessage(copy.catalog.rating.summary, {
		rating: ratingText(average),
		count: formatInteger(count),
	})
}

/** "Rated 4.5 out of 5 from 1,234 ratings" for screen readers. */
export function ratingAccessibilityText({ average, count }: Rating): string {
	const rating = ratingText(average)
	return count === 1
		? formatMessage(copy.catalog.rating.accessibilityOne, { rating })
		: formatMessage(copy.catalog.rating.accessibility, { rating, count: formatInteger(count) })
}

/** One sentence a screen reader reads for a whole product tile. */
export function productAccessibilityLabel(product: ProductCard): string {
	const { amountMinor, compareAtMinor, currency } = product.price
	const price = formatMoney(amountMinor, currency)
	const percent = discountPercent(amountMinor, compareAtMinor)
	const parts = [
		product.title,
		percent !== null && compareAtMinor !== null
			? formatMessage(copy.ui.priceWithCompareAt, {
					price,
					compareAt: formatMoney(compareAtMinor, currency),
					percent,
				})
			: price,
	]
	if (product.rating.count > 0) {
		parts.push(ratingAccessibilityText(product.rating))
	}
	parts.push(...productBadges(product).map((badge) => badge.label))
	return parts.join(', ')
}

export function ratingCountText(count: number): string {
	return count === 1
		? p.ratingCountOne
		: formatMessage(p.ratingCount, { count: formatInteger(count) })
}

export interface StockLine {
	label: string
	tone: 'success' | 'warning' | 'danger'
}

export function stockLine(
	variant: Pick<ProductVariant, 'availability' | 'lowStockCount'>,
): StockLine {
	switch (variant.availability) {
		case 'in_stock':
			return { label: p.stock.inStock, tone: 'success' }
		case 'low_stock':
			return {
				label:
					variant.lowStockCount === null
						? p.stock.lowStockFew
						: formatMessage(p.stock.lowStock, { count: variant.lowStockCount }),
				tone: 'warning',
			}
		case 'out_of_stock':
			return { label: p.stock.outOfStock, tone: 'danger' }
	}
}

/** "Official warranty, 12 months", or "No warranty". */
export function warrantyTitle(warranty: { type: WarrantyType; months: number }): string {
	if (warranty.type === 'none' || warranty.months === 0) return copy.catalog.warranty.none
	const duration =
		warranty.months === 1
			? p.warranty.monthsOne
			: formatMessage(p.warranty.months, { months: warranty.months })
	return formatMessage(p.warranty.title, { type: copy.catalog.warranty[warranty.type], duration })
}

/** The delivery fee as the server quoted it; the real total is always computed at checkout. */
export function deliveryFeeText({ feeMinor, currency }: DeliveryEstimate): string {
	if (feeMinor === 0) return p.delivery.free
	return formatMessage(p.delivery.fee, { fee: formatMoney(feeMinor, currency) })
}

/** "Free delivery on orders over Rs 5,000", or null when the fee has no threshold. */
export function freeOverText({
	feeMinor,
	freeOverMinor,
	currency,
}: DeliveryEstimate): string | null {
	if (feeMinor === 0 || freeOverMinor === null) return null
	return formatMessage(p.delivery.freeOver, { threshold: formatMoney(freeOverMinor, currency) })
}

/** "8 GB, 12 GB": every value with its unit, booleans as Yes/No. */
export function specValueText(spec: Pick<SpecEntry, 'dataType' | 'unit' | 'values'>): string {
	return spec.values.map((value) => specValueLabel(spec, value)).join(p.specs.valueSeparator)
}

const SPEC_GROUP_TITLES: Record<string, string> = p.specs.groups

export function specGroupTitle(groupKey: string): string {
	return SPEC_GROUP_TITLES[groupKey] ?? p.specs.otherGroup
}

/** "8 GB / 256 GB / Black": a variant's values, as buyers read them. */
export function optionValuesText(values: readonly string[]): string {
	return values.join(p.options.valueSeparator)
}

/** The first `count` specs by the category template's order, across all groups. */
export function keySpecs(groups: readonly SpecGroup[], count: number): SpecEntry[] {
	return groups
		.flatMap((group) => group.specs)
		.sort((a, b) => a.position - b.position || a.label.localeCompare(b.label))
		.slice(0, count)
}
