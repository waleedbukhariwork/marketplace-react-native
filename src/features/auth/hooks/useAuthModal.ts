import { router, useNavigation } from 'expo-router'
import { useCallback, useEffect, useRef } from 'react'

import { routes } from '@/config/routes'

import { useAppRoute } from './useAppRoute'
import { clearAccountIntent } from '../navigation/accountIntent'

/** Only for the `(auth)` layout: signing in closes the modal; root guards handle the rest. */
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
