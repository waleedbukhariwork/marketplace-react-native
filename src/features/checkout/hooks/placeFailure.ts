import { copy, formatMessage } from '@/i18n'
import { INVALID_RESPONSE_CODE, toAppError } from '@/lib/errors'

import { isOutcomeUnknown } from './unconfirmedOrder'
import type { CheckoutQuote } from '../types'

const t = copy.checkout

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
			message:
				appError.code === INVALID_RESPONSE_CODE ? t.unconfirmedResponse : t.unconfirmedNetwork,
		}
	}
	return { kind: 'notPlaced', title: t.notPlacedTitle, message: appError.userMessage }
}
