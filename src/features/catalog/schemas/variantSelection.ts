import { z } from 'zod'

import type { ProductDetail, ProductVariant } from '../types'

/*
 * Variant selection for the product page. Pure: the selected variant lives in the route
 * (`?variant=<id>`), so it survives back navigation and deep links, and everything shown is
 * derived from it here.
 */

export type OptionValueStatus = 'available' | 'out_of_stock' | 'unavailable'

export interface OptionChoice {
	value: string
	selected: boolean
	/**
	 * Judged together with the other selected values:
	 * - `available`: that combination exists and is in stock
	 * - `out_of_stock`: it exists, but no unit is left
	 * - `unavailable`: the product is not sold in that combination
	 */
	status: OptionValueStatus
}

export interface ProductOption {
	index: number
	name: string
	selectedValue: string | null
	choices: OptionChoice[]
}

export interface OptionChange {
	variant: ProductVariant
	/** Other options had to change, because the tapped value is not sold with them. */
	adjustedOthers: boolean
}

const variantIdSchema = z.uuid()

const isInStock = (variant: ProductVariant) => variant.availability !== 'out_of_stock'

/** The order buyers expect by default: in stock first, then cheapest, then the seller's order. */
function compareOffers(a: ProductVariant, b: ProductVariant): number {
	return (
		Number(isInStock(b)) - Number(isInStock(a)) ||
		a.price.amountMinor - b.price.amountMinor ||
		a.position - b.position ||
		a.id.localeCompare(b.id)
	)
}

/** Same values as `reference` on every option except `index`. */
function matchesOthers(
	variant: ProductVariant,
	reference: ProductVariant | null,
	index: number,
): boolean {
	if (!reference) return true
	return variant.optionValues.every(
		(value, position) => position === index || value === reference.optionValues[position],
	)
}

export function defaultVariant(variants: readonly ProductVariant[]): ProductVariant | null {
	return [...variants].sort(compareOffers)[0] ?? null
}

/** The `variant` route param as an id, or null when absent or malformed. */
export function parseVariantParam(value: string | string[] | undefined): string | null {
	const parsed = variantIdSchema.safeParse(Array.isArray(value) ? value[0] : value)
	return parsed.success ? parsed.data : null
}

/** The requested variant when it still exists; otherwise (unknown, stale, inactive) the default. */
export function resolveVariant(
	variants: readonly ProductVariant[],
	requestedId: string | null,
): ProductVariant | null {
	const requested = requestedId ? variants.find((variant) => variant.id === requestedId) : null
	return requested ?? defaultVariant(variants)
}

export function allOutOfStock(variants: readonly ProductVariant[]): boolean {
	return variants.length > 0 && !variants.some(isInStock)
}

/** Every value of every option, in the seller's order, with its status next to `selected`. */
export function describeOptions(
	optionNames: readonly string[],
	variants: readonly ProductVariant[],
	selected: ProductVariant | null,
): ProductOption[] {
	return optionNames.map((name, index) => {
		const values = [...new Set(variants.map((variant) => variant.optionValues[index]))].filter(
			(value): value is string => value !== undefined,
		)
		const selectedValue = selected?.optionValues[index] ?? null
		return {
			index,
			name,
			selectedValue,
			choices: values.map((value) => {
				const combination = variants.filter(
					(variant) =>
						variant.optionValues[index] === value && matchesOthers(variant, selected, index),
				)
				const status: OptionValueStatus =
					combination.length === 0
						? 'unavailable'
						: combination.some(isInStock)
							? 'available'
							: 'out_of_stock'
				return { value, selected: value === selectedValue, status }
			}),
		}
	})
}

/**
 * The variant to show after the buyer taps `value` on option `index`: the same combination when
 * it exists, otherwise the variant that keeps the most of their other choices (then the best
 * offer). Null when no variant has that value.
 */
export function chooseOption(
	variants: readonly ProductVariant[],
	selected: ProductVariant | null,
	index: number,
	value: string,
): OptionChange | null {
	const candidates = variants.filter((variant) => variant.optionValues[index] === value)
	const exact = candidates.find((variant) => matchesOthers(variant, selected, index))
	if (exact) return { variant: exact, adjustedOthers: false }

	const kept = (variant: ProductVariant) =>
		selected
			? variant.optionValues.filter((v, position) => v === selected.optionValues[position]).length
			: 0
	const best = [...candidates].sort((a, b) => kept(b) - kept(a) || compareOffers(a, b))[0]
	return best ? { variant: best, adjustedOthers: true } : null
}

/** The selected variant's own photos first, then the rest, each in the server's order. */
export function galleryImages(
	images: ProductDetail['images'],
	variantId: string | null,
): ProductDetail['images'] {
	if (variantId === null) return images
	return [
		...images.filter((image) => image.variantId === variantId),
		...images.filter((image) => image.variantId !== variantId),
	]
}
