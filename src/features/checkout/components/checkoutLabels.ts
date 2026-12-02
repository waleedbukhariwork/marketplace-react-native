import { copy, formatDateRange, formatMessage, formatMoney } from '@/i18n'
import { toAppError } from '@/lib/errors'

import { isOutcomeUnknown } from '../hooks/unconfirmedOrder'
import type { CheckoutQuote } from '../types'

const t = copy.checkout

/** Why the order cannot be placed, in the buyer's words; null when nothing blocks it. */
export function blockerText(quote: CheckoutQuote): string | null {
	switch (quote.blocker) {
		case null:
		case 'empty_cart':
		case 'lines_need_attention':
			// Shown by their own sections (empty state, items to update).
			return null
		case 'address_not_deliverable':
			return t.notDeliverable
		case 'cod_unavailable':
			return formatMessage(t.codUnavailable, { city: quote.address.city?.name ?? '' })
		case 'cod_open_limit':
			return formatMessage(t.codOpenLimit, { count: quote.payment.openCodCheckouts })
		case 'cod_total_limit':
			return formatMessage(t.codTotalLimit, {
				amount: formatMoney(quote.payment.maxCodTotalMinor, quote.cart.currency),
			})
	}
}

/** "Thu, 5 Dec – Sat, 7 Dec", or null when there is no estimate. */
export function arrivalText(earliest: string | null, latest: string | null): string | null {
	return earliest && latest
		? formatMessage(t.arrives, { dates: formatDateRange(earliest, latest) })
		: null
}

/** What to tell the buyer after a failed placement, and whether the quote must be fetched again. */
export type PlaceFailure =
	| { kind: 'priceChanged'; previous: CheckoutQuote }
	| { kind: 'line'; variantId: string | null; message: string }
	| { kind: 'refused'; message: string }
	/** The order may have gone through: retrying (same key) returns it rather than a second one. */
	| { kind: 'unconfirmed'; title: string; message: string }
	/** An earlier attempt from this checkout went through; the buyer changed it since. */
	| { kind: 'alreadyPlaced'; title: string; message: string }
	| { kind: 'notPlaced'; title: string; message: string }

export function placeFailure(error: unknown, attempted: CheckoutQuote): PlaceFailure {
	const appError = toAppError(error)
	switch (appError.code) {
		case 'EL001':
			return { kind: 'priceChanged', previous: attempted }
		case 'EL002':
		case 'EL003':
		case 'EL008': {
			const variantId = appError.subjectId ?? null
			const line = attempted.cart.lines.find((candidate) => candidate.variantId === variantId)
			return {
				kind: 'line',
				variantId,
				message: line?.product
					? formatMessage(t.lineProblem, {
							title: line.product.title,
							message: appError.userMessage,
						})
					: appError.userMessage,
			}
		}
		case 'EL004':
		case 'EL005':
		case 'EL011':
			return { kind: 'refused', message: appError.userMessage }
		case 'EL012':
			return { kind: 'alreadyPlaced', title: t.alreadyPlacedTitle, message: t.alreadyPlaced }
	}
	if (isOutcomeUnknown(appError)) {
		return {
			kind: 'unconfirmed',
			title: t.unconfirmedTitle,
			message: appError.kind === 'unexpected' ? t.unconfirmedUnexpected : t.unconfirmedNetwork,
		}
	}
	return { kind: 'notPlaced', title: t.notPlacedTitle, message: appError.userMessage }
}

/** "Redmi Note 14 is now Rs 59,999 (was Rs 57,999)." for each line whose price moved. */
export function priceChanges(previous: CheckoutQuote, current: CheckoutQuote): string[] {
	const currency = current.cart.currency
	const changes = current.cart.lines.flatMap((line) => {
		const before = previous.cart.lines.find((candidate) => candidate.variantId === line.variantId)
		if (
			!line.product ||
			line.unitPriceMinor === null ||
			before?.unitPriceMinor == null ||
			before.unitPriceMinor === line.unitPriceMinor
		) {
			return []
		}
		return [
			formatMessage(t.priceChangedLine, {
				title: line.product.title,
				price: formatMoney(line.unitPriceMinor, currency),
				previous: formatMoney(before.unitPriceMinor, currency),
			}),
		]
	})
	const { totalMinor } = current.cart
	const previousTotal = previous.cart.totalMinor
	if (totalMinor !== null && previousTotal !== null && totalMinor !== previousTotal) {
		changes.push(
			formatMessage(t.totalChanged, {
				total: formatMoney(totalMinor, currency),
				previous: formatMoney(previousTotal, currency),
			}),
		)
	}
	return changes
}
