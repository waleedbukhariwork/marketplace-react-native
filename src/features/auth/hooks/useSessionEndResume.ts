import { router, usePathname, type Href } from 'expo-router'
import { useEffect, useRef } from 'react'

import { routes } from '@/config/routes'

import { setAccountIntent } from '../navigation/accountIntent'
import type { AppRoute } from '../navigation/resolveAppRoute'

/**
 * When a customer's session ends while they are on one of `paths` (an expired session, not a
 * sign-out from the Account tab), the guard removes that screen; this asks them to sign in and
 * brings them back to it. Mounted once, at the root, which supplies the allow-list.
 */
export function useSessionEndResume(route: AppRoute, paths: readonly (Href & string)[]): void {
	const pathname = usePathname()
	const previousRoute = useRef(route)
	const lastCustomerPath = useRef<string | null>(null)

	useEffect(() => {
		const was = previousRoute.current
		previousRoute.current = route
		if (was !== 'customer' || route !== 'guest') return
		const href = paths.find((path) => path === lastCustomerPath.current)
		if (href === undefined) return
		setAccountIntent({ kind: 'open', href }, Date.now())
		router.push(routes.signIn)
	}, [route, paths])

	// Runs after the effect above, so it still holds the path from before the session ended.
	useEffect(() => {
		if (route === 'customer') lastCustomerPath.current = pathname
	}, [route, pathname])
}
