import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { appConfig } from '@/config/app'
import { noSignedInCustomer, useCustomerId } from '@/features/auth/hooks/useCustomerId'
import { useIsCurrentCustomer } from '@/features/auth/hooks/useIsCurrentCustomer'
import { createPendingChanges } from '@/lib/query/pendingChanges'
import { queryKeys } from '@/lib/query/queryKeys'

import { withPreferenceChange } from '../schemas/notificationSchemas'
import {
	getNotificationPreferences,
	setNotificationPreference,
} from '../services/notificationPreferencesService'
import type { NotificationPreferenceChange, NotificationPreferences } from '../types'

/** The signed-in customer's choices; disabled for guests. */
export function useNotificationPreferences() {
	const userId = useCustomerId()
	return useQuery({
		queryKey: queryKeys.notifications.preferences(userId ?? ''),
		queryFn: ({ signal }) => getNotificationPreferences(signal),
		staleTime: appConfig.notifications.preferencesStaleTimeMs,
		enabled: userId !== null,
	})
}

/** A change with the account it was made for: its outcome belongs to that account only. */
interface PreferenceRequest extends NotificationPreferenceChange {
	userId: string
}

const pendingPreferences = createPendingChanges<NotificationPreferences, PreferenceRequest>(
	withPreferenceChange,
)

/**
 * Switches move at once and the server decides. Changes run one after another, so each answer
 * holds every earlier accepted change; a failure drops only its own change.
 */
export function useSetNotificationPreference() {
	const queryClient = useQueryClient()
	const userId = useCustomerId()
	const isCurrentCustomer = useIsCurrentCustomer()

	const mutation = useMutation({
		scope: { id: 'notification-preferences' },
		mutationFn: ({ topic, enabled }: PreferenceRequest) =>
			setNotificationPreference({ topic, enabled }),
		onMutate: async (request: PreferenceRequest) => {
			const key = queryKeys.notifications.preferences(request.userId)
			const shown = pendingPreferences.start(queryClient, key, request)
			await queryClient.cancelQueries({ queryKey: key })
			if (shown) queryClient.setQueryData<NotificationPreferences>(key, shown)
		},
		onSuccess: (stored, request) => settle(request, stored),
		onError: (_error, request) => settle(request, null),
	})

	function settle(request: PreferenceRequest, stored: NotificationPreferences | null) {
		const key = queryKeys.notifications.preferences(request.userId)
		const { shown, idle } = pendingPreferences.finish(
			queryClient,
			key,
			request,
			stored ? () => stored : undefined,
		)
		if (!isCurrentCustomer(request.userId)) return
		if (shown) queryClient.setQueryData<NotificationPreferences>(key, shown)
		if (idle && !stored) void queryClient.invalidateQueries({ queryKey: key })
	}

	return {
		/** Rejects with an AppError the UI can show. */
		setPreference: async (change: NotificationPreferenceChange): Promise<void> => {
			if (userId === null) throw noSignedInCustomer()
			await mutation.mutateAsync({ ...change, userId })
		},
	}
}
