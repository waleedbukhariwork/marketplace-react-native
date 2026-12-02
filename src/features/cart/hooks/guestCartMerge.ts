import { focusManager, onlineManager, useQueryClient } from '@tanstack/react-query'
import { useEffect, useSyncExternalStore } from 'react'

import { useCustomerId } from '@/features/auth/hooks/useCustomerId'
import type { AppRoute } from '@/features/auth/navigation/resolveAppRoute'
import { useBuyerCityId } from '@/features/catalog/hooks/buyerCity'
import { logger } from '@/lib/logger'
import { queryKeys } from '@/lib/query/queryKeys'

import { getGuestCart, setGuestQuantity, useGuestCart } from './guestCart'
import { mergeCart } from '../services/cartService'

/*
 * The merge of a guest's device cart into their account, as a small store, so checkout can wait
 * for it: quoting or placing an order before it finishes would leave out the guest's lines.
 * A failed merge is retried when the device reconnects, the app returns to the foreground or the
 * buyer asks (`retryGuestCartMerge`), never in a loop. The state belongs to one account: another
 * account signing in starts afresh.
 */
type MergeStatus = 'idle' | 'merging' | 'failed'

interface MergeState {
	status: MergeStatus
	/** The account the status is about. */
	userId: string | null
	attempt: number
}

let state: MergeState = { status: 'idle', userId: null, attempt: 0 }
// The customer signed in now, as last seen by the root hook.
let signedInUserId: string | null = null
const listeners = new Set<() => void>()

function update(next: Partial<MergeState>): void {
	state = { ...state, ...next }
	listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void): () => void {
	listeners.add(listener)
	return () => listeners.delete(listener)
}

export function retryGuestCartMerge(): void {
	if (state.status !== 'failed') return
	update({ status: 'idle', attempt: state.attempt + 1 })
}

/** Test-only reset of module state. */
export function resetGuestCartMerge(): void {
	state = { status: 'idle', userId: null, attempt: 0 }
	signedInUserId = null
}

/**
 * Moves a guest's device cart into the account when they become a signed-in customer (also on
 * a later launch if an earlier merge failed). Mounted once, at the root.
 */
export function useGuestCartMerge(route: AppRoute): void {
	const queryClient = useQueryClient()
	const userId = useCustomerId()
	const cityId = useBuyerCityId()
	const guestLines = useGuestCart()
	const attempt = useSyncExternalStore(subscribe, () => state.attempt)

	useEffect(() => {
		const retry = () => {
			if (onlineManager.isOnline() && focusManager.isFocused()) retryGuestCartMerge()
		}
		const unsubscribeOnline = onlineManager.subscribe(retry)
		const unsubscribeFocus = focusManager.subscribe(retry)
		return () => {
			unsubscribeOnline()
			unsubscribeFocus()
		}
	}, [])

	useEffect(() => {
		signedInUserId = userId
		// One merge at a time, whoever it is for: its outcome starts the next one.
		if (state.status === 'merging') return
		if (state.userId !== userId) update({ status: 'idle', userId })
		if (route !== 'customer' || userId === null || state.status !== 'idle') return
		const lines = getGuestCart()
		if (lines.length === 0) return
		update({ status: 'merging' })
		mergeCart(lines, cityId)
			.then((cart) => {
				// The lines are in that account now; lines added while the request ran stay for the next.
				lines.forEach((line) => setGuestQuantity(line.variantId, 0))
				// Signed out (or switched account) meanwhile: never cache one account's cart for another.
				if (signedInUserId !== userId) {
					update({ status: 'idle', attempt: state.attempt + 1 })
					return
				}
				queryClient.setQueryData(queryKeys.cart.own(userId, cityId), cart)
				void queryClient.invalidateQueries({ queryKey: queryKeys.cart.all })
				void queryClient.invalidateQueries({ queryKey: queryKeys.checkout.quotes })
				update({ status: 'idle' })
			})
			.catch((error: unknown) => {
				logger.error('Guest cart merge failed', error)
				update(
					signedInUserId === userId
						? { status: 'failed' }
						: { status: 'idle', attempt: state.attempt + 1 },
				)
			})
	}, [route, userId, cityId, queryClient, guestLines, attempt])
}

export interface GuestCartMergeState {
	/** Device lines are on their way into the account: the account cart is not complete yet. */
	pending: boolean
	/** The merge failed; device lines are still waiting. */
	failed: boolean
	/** Device lines waiting to join the account (counted in the cart badge meanwhile). */
	waitingCount: number
	retry: () => void
}

/** For screens that must see the complete account cart (cart, checkout). */
export function useGuestCartMergeState(): GuestCartMergeState {
	const userId = useCustomerId()
	const guestLines = useGuestCart()
	const current = useSyncExternalStore(subscribe, () => state)
	const waiting = userId !== null && guestLines.length > 0
	// A status recorded for another account does not apply: the root effect resets it.
	const status = current.userId === userId ? current.status : 'idle'
	return {
		// `idle` with lines waiting: the root merge effect starts in the same commit.
		pending: waiting && status !== 'failed',
		failed: waiting && status === 'failed',
		waitingCount: waiting ? guestLines.reduce((total, line) => total + line.quantity, 0) : 0,
		retry: retryGuestCartMerge,
	}
}
