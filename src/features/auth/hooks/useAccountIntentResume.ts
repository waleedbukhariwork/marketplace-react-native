import { router } from 'expo-router'
import { useEffect, useRef } from 'react'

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
	}
}

/** Finishes a guest's action once they are a customer; any other outcome discards it. */
export function useAccountIntentResume(route: AppRoute, handlers: AccountActionHandlers): void {
	// The latest handlers, without re-running the effect when their identity changes.
	const handlersRef = useRef(handlers)
	useEffect(() => {
		handlersRef.current = handlers
	}, [handlers])

	useEffect(() => {
		if (route === 'customer') {
			const intent = takeAccountIntent(Date.now())
			if (intent?.kind === 'open') router.push(intent.href)
			if (intent?.kind === 'perform') perform(intent.action, handlersRef.current)
			return
		}
		if (route === 'vendor' || route === 'recovery' || route === 'account_issue') {
			clearAccountIntent()
		}
	}, [route])
}
