import { useOwnProfile } from './useOwnProfile'
import { resolveAppRoute, type AppRoute } from '../navigation/resolveAppRoute'
import { useAuth } from '../providers/AuthProvider'

export function useAppRoute(): AppRoute {
	const { status, recovery } = useAuth()
	const profile = useOwnProfile()
	return resolveAppRoute({
		authStatus: status,
		recovery,
		profile: { status: profile.status, data: profile.data },
	})
}
