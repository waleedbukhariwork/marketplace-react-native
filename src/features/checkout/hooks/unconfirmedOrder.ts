import { appConfig } from '@/config/app'
import { INVALID_RESPONSE_CODE, toAppError } from '@/lib/errors'

import type { PlaceOrderRequest } from '../types'

// The last order whose outcome is unknown, per account, in memory. Checkout reuses its key so
// returning cannot order twice; after EL012, resending it returns the placed order.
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

/**
 * The request may or may not have been placed (no answer, or one that could not be read):
 * retrying with the same key is the safe answer. Any other failure means nothing was written.
 */
export function isOutcomeUnknown(error: unknown): boolean {
	const { kind, code } = toAppError(error)
	return kind === 'network' || kind === 'timeout' || code === INVALID_RESPONSE_CODE
}
