import { appConfig } from '@/config/app'
import { toAppError } from '@/lib/errors'

import type { PlaceOrderRequest } from '../types'

/*
 * The last order request whose outcome is unknown (the connection dropped, or the response could
 * not be read), per account and in memory only. Checkout reuses its key for a while, so a buyer
 * who leaves and comes back cannot place the same order twice; and when the server reports the
 * key as used (EL012), resending this request returns the order it placed.
 */
interface UnconfirmedOrder {
	userId: string
	request: PlaceOrderRequest
	recordedAt: number
}

let unconfirmed: UnconfirmedOrder | null = null

export function rememberUnconfirmedOrder(userId: string, request: PlaceOrderRequest): void {
	unconfirmed = { userId, request, recordedAt: Date.now() }
}

/** The outcome is known now (placed, or refused with nothing written). */
export function forgetUnconfirmedOrder(userId: string): void {
	if (unconfirmed?.userId === userId) unconfirmed = null
}

export function getUnconfirmedOrder(userId: string | null): PlaceOrderRequest | null {
	if (!unconfirmed || unconfirmed.userId !== userId) return null
	if (Date.now() - unconfirmed.recordedAt > appConfig.checkout.unconfirmedAttemptTtlMs) {
		unconfirmed = null
		return null
	}
	return unconfirmed.request
}

/** The request may or may not have been placed: retrying with the same key is the safe answer. */
export function isOutcomeUnknown(error: unknown): boolean {
	const { kind } = toAppError(error)
	return kind === 'network' || kind === 'timeout' || kind === 'unexpected'
}
