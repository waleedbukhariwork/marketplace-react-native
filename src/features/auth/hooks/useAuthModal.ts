import { router, useNavigation } from 'expo-router'
import { useCallback, useEffect, useRef } from 'react'

import { routes } from '@/config/routes'

import { useAppRoute } from './useAppRoute'
import { clearAccountIntent } from '../navigation/accountIntent'

/**
 * Owns the auth modal's lifetime. Call only from the `(auth)` layout, whose navigation is the
 * modal's entry in the root stack. Signing in closes it so the buyer is back where they were;
 * every other route change is handled by the root guards.
 */
export function useAuthModal(): { close: () => void } {
	const navigation = useNavigation()
	const route = useAppRoute()
	const closing = useRef(false)
	const latestRoute = useRef(route)

	const close = useCallback(() => {
		if (closing.current) return
		closing.current = true
		if (navigation.canGoBack()) {
			navigation.goBack()
		} else {
			// Opened directly from a link with nothing underneath: land on the shop instead.
			router.replace(routes.shopHome)
		}
	}, [navigation])

	useEffect(() => {
		latestRoute.current = route
		if (route === 'resolving' || route === 'customer') close()
	}, [route, close])

	// However the modal goes away (close button, swipe, system back), leaving it still signed
	// out means whatever the guest was heading to no longer applies.
	useEffect(
		() => () => {
			if (latestRoute.current === 'guest') clearAccountIntent()
		},
		[],
	)

	return { close }
}
