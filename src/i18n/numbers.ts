import { copy } from './catalog'

const GROUPS_OF_THREE = /\B(?=(\d{3})+(?!\d))/g

/** Whole numbers with the catalog's grouping ("1,234"); deterministic across engines, like money. */
export function formatInteger(value: number): string {
	if (!Number.isSafeInteger(value)) {
		throw new RangeError(`Expected a safe integer, got ${value}`)
	}
	const grouped = String(Math.abs(value)).replace(GROUPS_OF_THREE, copy.money.groupSeparator)
	return value < 0 ? `${copy.money.minusSign}${grouped}` : grouped
}

/** A number rounded to `fractionDigits` decimals ("4.5", "1,234.0"), with the catalog's separators. */
export function formatDecimal(value: number, fractionDigits: number): string {
	if (!Number.isFinite(value)) {
		throw new RangeError(`Expected a finite number, got ${value}`)
	}
	const factor = 10 ** fractionDigits
	const scaled = Math.round(Math.abs(value) * factor)
	const whole = formatInteger(Math.floor(scaled / factor))
	const unsigned =
		fractionDigits > 0
			? `${whole}${copy.money.decimalSeparator}${String(scaled % factor).padStart(fractionDigits, '0')}`
			: whole
	return value < 0 && scaled > 0 ? `${copy.money.minusSign}${unsigned}` : unsigned
}

// Wider counts would not fit a badge; the exact number belongs in the accessibility label.
const MAX_BADGE_COUNT = 99

/** A count for a small badge: "7", or "99+" above 99. */
export function formatBadgeCount(count: number): string {
	return count > MAX_BADGE_COUNT ? copy.ui.badgeOverflow : formatInteger(count)
}
