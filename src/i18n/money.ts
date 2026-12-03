import { copy, formatMessage } from './catalog'
import { formatInteger } from './numbers'

export type CurrencyCode = 'PKR'

// ISO 4217 minor-unit exponents. Amounts everywhere are integers in these units.
const MINOR_DIGITS: Record<CurrencyCode, number> = { PKR: 2 }

function formatAmount(minor: number, currency: CurrencyCode): string {
	if (!Number.isSafeInteger(minor)) {
		throw new RangeError(`Money amounts must be safe integers in minor units, got ${minor}`)
	}
	const digits = MINOR_DIGITS[currency]
	const factor = 10 ** digits
	const absolute = Math.abs(minor)
	const major = formatInteger(Math.floor(absolute / factor))
	const fraction = absolute % factor
	// Whole amounts drop the fraction, as local retail prices are shown ("Rs 124,999").
	const amount =
		fraction === 0
			? major
			: `${major}${copy.money.decimalSeparator}${String(fraction).padStart(digits, '0')}`
	return minor < 0 ? `${copy.money.minusSign}${amount}` : amount
}

/**
 * Formats an amount in minor units for display, e.g. `formatMoney(12499900, 'PKR')` →
 * "Rs 124,999". Deterministic across platforms instead of depending on the engine's Intl data.
 */
export function formatMoney(minor: number, currency: CurrencyCode): string {
	return formatMessage(copy.money.currencies[currency], { amount: formatAmount(minor, currency) })
}

/** Whole-number percentage saved, or null when there is no real saving to show. */
export function discountPercent(
	price: number,
	compareAt: number | null | undefined,
): number | null {
	if (compareAt == null || compareAt <= price || compareAt <= 0) return null
	// Rounded down so a saving is never overstated.
	const percent = Math.floor(((compareAt - price) / compareAt) * 100)
	return percent >= 1 ? percent : null
}

/** What a screen reader hears for a price: "Rs 99,999, was Rs 119,999, 16% off", or the price. */
export function priceAccessibilityText(
	minor: number,
	compareAt: number | null | undefined,
	currency: CurrencyCode,
): string {
	const price = formatMoney(minor, currency)
	const percent = discountPercent(minor, compareAt)
	if (percent === null || compareAt == null) return price
	return formatMessage(copy.ui.priceWithCompareAt, {
		price,
		compareAt: formatMoney(compareAt, currency),
		percent,
	})
}
