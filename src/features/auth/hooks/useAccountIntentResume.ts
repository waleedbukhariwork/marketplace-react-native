import { router } from 'expo-router'
import { useEffect, useEffectEvent, useRef } from 'react'

import {
	clearAccountIntent,
	takeAccountIntent,
	type AccountAction,
	type AccountActionHandlers,
} from '../navigation/accountIntent'
import type { AppRoute } from '../navigation/resolveAppRoute'

function perform(action: AccountAction, handlers: AccountActionHandlers): void {
	switch (action.type) {
		case 'saveToWishlist':
			handlers.saveToWishlist(action)
			return
		case 'addToCart':
			handlers.addToCart(action)
			return
	}
}

/** Finishes a guest's action once they are a customer; any other outcome discards it. */
export function useAccountIntentResume(route: AppRoute, handlers: AccountActionHandlers): void {
	const run = useEffectEvent((action: AccountAction) => perform(action, handlers))
	const previousRoute = useRef(route)

	useEffect(() => {
		const was = previousRoute.current
		previousRoute.current = route
		if (route === 'customer') {
			const intent = takeAccountIntent(Date.now())
			if (intent?.kind === 'open') router.push(intent.href)
			if (intent?.kind === 'perform') run(intent.action)
			return
		}
		// A guest signing in stays at guest until signed in, so arriving at guest from another
		// route means a session ended or never resolved, and the next person must not inherit it.
		const becameGuest = route === 'guest' && was !== 'guest'
		if (becameGuest || route === 'vendor' || route === 'recovery' || route === 'account_issue') {
			clearAccountIntent()
		}
	}, [route])
}
