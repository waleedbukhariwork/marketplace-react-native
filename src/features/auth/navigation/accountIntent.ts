import type { Href } from 'expo-router'

import { appConfig } from '@/config/app'

/**
 * Actions a guest can start before signing in and finish after. An allow-list: each entry is
 * typed data, never a URL or code from a link.
 */
export type AccountAction =
	{ type: 'saveToWishlist'; productId: string } | { type: 'addToCart'; variantId: string }

export type AccountActionHandlers = {
	[Type in AccountAction['type']]: (action: Extract<AccountAction, { type: Type }>) => void
}

export type AccountIntent =
	{ kind: 'open'; href: Href } | { kind: 'perform'; action: AccountAction }

interface PendingIntent {
	intent: AccountIntent
	createdAt: number
}

// In memory on purpose: an intent must not survive an app restart or reach another account.
let pending: PendingIntent | null = null

/** Remembers what a guest was doing when sign-in was required; a newer intent replaces it. */
export function setAccountIntent(intent: AccountIntent, now: number): void {
	pending = { intent, createdAt: now }
}

/** Returns the intent once (then forgets it), or null if none is pending or it went stale. */
export function takeAccountIntent(now: number): AccountIntent | null {
	const current = pending
	pending = null
	if (!current) return null
	const age = now - current.createdAt
	return age >= 0 && age <= appConfig.auth.accountIntentTtlMs ? current.intent : null
}

export function clearAccountIntent(): void {
	pending = null
}
