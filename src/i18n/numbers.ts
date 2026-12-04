import { copy, formatMessage } from './catalog'

const GROUPS_OF_THREE = /\B(?=(\d{3})+(?!\d))/g
const n = copy.numbers

/** The one place sign, grouping and decimal separator rules live; money and counts build on it. */
export function joinNumber(negative: boolean, whole: number, fraction = 0, digits = 0): string {
	const grouped = String(whole).replace(GROUPS_OF_THREE, n.groupSeparator)
	const text =
		digits > 0
			? `${grouped}${n.decimalSeparator}${String(fraction).padStart(digits, '0')}`
			: grouped
	return negative ? `${n.minusSign}${text}` : text
}

/** Whole numbers with the catalog's grouping ("1,234"); deterministic across engines, like money. */
export function formatInteger(value: number): string {
	if (!Number.isSafeInteger(value)) {
		throw new RangeError(`Expected a safe integer, got ${value}`)
	}
	return joinNumber(value < 0, Math.abs(value))
}

/** A number rounded to `fractionDigits` decimals ("4.5", "1,234.0"), with the catalog's separators. */
export function formatDecimal(value: number, fractionDigits: number): string {
	if (!Number.isFinite(value)) {
		throw new RangeError(`Expected a finite number, got ${value}`)
	}
	const factor = 10 ** fractionDigits
	const scaled = Math.round(Math.abs(value) * factor)
	return joinNumber(
		value < 0 && scaled > 0,
		Math.floor(scaled / factor),
		scaled % factor,
		fractionDigits,
	)
}

// Wider counts would not fit a badge; the exact number belongs in the accessibility label.
const MAX_BADGE_COUNT = 99

/** A count for a small badge: "7", or "99+" above 99. */
export function formatBadgeCount(count: number): string {
	return count > MAX_BADGE_COUNT
		? formatMessage(copy.ui.badgeOverflow, { max: MAX_BADGE_COUNT })
		: formatInteger(count)
}
