import { useOwnProfile } from './useOwnProfile'
import { resolveAppRoute, type AppRoute } from '../navigation/resolveAppRoute'
import { useAuth } from '../providers/AuthProvider'

export function useAppRoute(): AppRoute {
	const { status, isRecoveringPassword } = useAuth()
	const profile = useOwnProfile()
	return resolveAppRoute({
		authStatus: status,
		isRecoveringPassword,
		profile: { status: profile.status, data: profile.data },
	})
}
