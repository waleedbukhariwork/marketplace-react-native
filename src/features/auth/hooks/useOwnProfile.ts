import { useQuery } from '@tanstack/react-query'

import { appConfig } from '@/config/app'
import { queryKeys } from '@/lib/query/queryKeys'

import { useAuth } from '../providers/AuthProvider'
import { getOwnProfile } from '../services/profileService'

export function useOwnProfile() {
	const { user } = useAuth()
	const userId = user?.id

	return useQuery({
		queryKey: queryKeys.profile.own(userId ?? ''),
		queryFn: () => {
			if (!userId) throw new Error('useOwnProfile requires a signed-in user')
			return getOwnProfile(userId)
		},
		enabled: Boolean(userId),
		staleTime: appConfig.query.profileStaleTimeMs,
	})
}
