import { Redirect } from 'expo-router'

import { LoadingView } from '@/components/ui'
import { useAppRoute } from '@/features/auth/hooks/useAppRoute'
import { APP_ROUTE_HREF } from '@/features/auth/navigation/resolveAppRoute'

// Entry point and the anchor guards redirect to.
export default function Index() {
	const route = useAppRoute()
	if (route === 'loading') return <LoadingView />
	return <Redirect href={APP_ROUTE_HREF[route]} />
}
