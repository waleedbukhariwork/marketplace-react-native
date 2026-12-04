import { router, type Href } from 'expo-router'
import { useCallback } from 'react'

import { routes } from '@/config/routes'

import { useAppRoute } from './useAppRoute'
import {
	setAccountIntent,
	type AccountAction,
	type AccountIntent,
} from '../navigation/accountIntent'

/** Signed-in customers continue now; guests sign in first and continue afterwards. */
function useGate(): (intent: AccountIntent, now: () => void) => void {
	const route = useAppRoute()
	return useCallback(
		(intent: AccountIntent, now: () => void) => {
			if (route === 'customer') {
				now()
				return
			}
			setAccountIntent(intent, Date.now())
			// While the role is still resolving the buyer is already signed in: just wait for it.
			if (route === 'guest') router.push(routes.signIn)
		},
		[route],
	)
}

/**
 * Opens an account-only screen. Guests are sent to sign-in first and land on `href` once
 * signed in as a customer. UX only: the screen itself is guarded and the data is RLS-protected.
 */
export function useRequireAccount(): (href: Href) => void {
	const gate = useGate()
	return useCallback((href: Href) => gate({ kind: 'open', href }, () => router.push(href)), [gate])
}

/**
 * Runs an account-only action (`run`) for customers; for guests, signs in first and then the
 * root's handler for `action` finishes it (`useAccountIntentResume`).
 */
export function useAccountAction(): (action: AccountAction, run: () => void) => void {
	const gate = useGate()
	return useCallback(
		(action: AccountAction, run: () => void) => gate({ kind: 'perform', action }, run),
		[gate],
	)
}
