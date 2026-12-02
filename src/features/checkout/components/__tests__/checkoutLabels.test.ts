import type { CheckoutQuote } from '@/features/checkout/types'
import { copy } from '@/i18n'
import { AppError, type AppErrorKind } from '@/lib/errors'

import { placeFailure } from '../checkoutLabels'

const attempted = { cart: { lines: [] } } as unknown as CheckoutQuote
const t = copy.checkout

const error = (kind: AppErrorKind, code?: string) =>
	new AppError('detail', { kind, userMessage: 'safe message', code })

describe('placeFailure', () => {
	it.each([
		['network', undefined, t.unconfirmedNetwork],
		['timeout', undefined, t.unconfirmedNetwork],
		['unexpected', 'invalid_response', t.unconfirmedUnexpected],
		['unexpected', undefined, t.unconfirmedUnexpected],
	] as const)(
		'treats a %s (%s) failure as unconfirmed: the order may have gone through',
		(kind, code, message) => {
			expect(placeFailure(error(kind, code), attempted)).toEqual({
				kind: 'unconfirmed',
				title: t.unconfirmedTitle,
				message,
			})
		},
	)

	it('reports a reused key (EL012) as an order already placed', () => {
		expect(placeFailure(error('validation', 'EL012'), attempted)).toEqual({
			kind: 'alreadyPlaced',
			title: t.alreadyPlacedTitle,
			message: t.alreadyPlaced,
		})
	})

	it('reports a cash-on-delivery limit as a refusal with its own message', () => {
		expect(placeFailure(error('validation', 'EL004'), attempted)).toEqual({
			kind: 'refused',
			message: 'safe message',
		})
	})

	it('says the order was not placed only when the server refused it', () => {
		expect(placeFailure(error('authentication'), attempted)).toEqual({
			kind: 'notPlaced',
			title: t.notPlacedTitle,
			message: 'safe message',
		})
	})
})
