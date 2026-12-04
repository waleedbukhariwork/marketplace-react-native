import { useMutation, useQueryClient } from '@tanstack/react-query'

import { queryKeys } from '@/lib/query/queryKeys'

import { useAuth } from '../providers/AuthProvider'
import type { ProfileFormValues } from '../schemas/authSchemas'
import { updateOwnFullName } from '../services/profileService'

/** Saves the caller's name; the cached profile updates so the greeting changes at once. */
export function useUpdateProfile() {
	const queryClient = useQueryClient()
	const userId = useAuth().user?.id
	return useMutation({
		mutationFn: ({ fullName }: ProfileFormValues) => {
			if (!userId) throw new Error('useUpdateProfile requires a signed-in user')
			return updateOwnFullName(userId, fullName)
		},
		onSuccess: (profile) => queryClient.setQueryData(queryKeys.profile.own(profile.id), profile),
	})
}
