import { router, useNavigation, usePathname } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'

import { routes } from '@/config/routes'

import { useAppRoute } from './useAppRoute'
import { clearAccountIntent } from '../navigation/accountIntent'
import type { AppRoute } from '../navigation/resolveAppRoute'

const RESET_PATHS: readonly string[] = [routes.forgotPassword, routes.resetPassword]

const isSignedIn = (route: AppRoute) => route === 'resolving' || route === 'customer'

/** Only for the `(auth)` layout: signing in closes the modal; root guards handle the rest. */
export function useAuthModal(): { close: () => void } {
	const navigation = useNavigation()
	const route = useAppRoute()
	const pathname = usePathname()
	const closing = useRef(false)
	const latestRoute = useRef(route)
	// Opened signed in for a reset (from Security), it stays open: the reset screens lock the email
	// to this account and lead nowhere else. Decided once, so a guest's modal still closes on sign-in.
	const [openedForReset] = useState(() => isSignedIn(route) && RESET_PATHS.includes(pathname))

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
		if (!openedForReset && isSignedIn(route)) close()
	}, [route, close, openedForReset])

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
