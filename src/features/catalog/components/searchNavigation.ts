import { router } from 'expo-router'

import { routes } from '@/config/routes'

/** Back to where search was opened from, or the shop home when it was opened from a link. */
export function leaveSearch(): void {
	if (router.canGoBack()) router.back()
	else router.replace(routes.shopHome)
}
