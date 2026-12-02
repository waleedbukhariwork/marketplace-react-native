import { onlineManager } from '@tanstack/react-query'
import { useState } from 'react'

export interface Refresh {
	/** Drives pull-to-refresh. */
	refreshing: boolean
	refresh: () => Promise<void>
}

/**
 * A user-initiated refresh (pull-to-refresh). Offline it does nothing: a refetch would pause
 * and leave the spinner up, so what is shown stays as it is.
 */
export function useRefresh(refetch: () => Promise<unknown>): Refresh {
	const [refreshing, setRefreshing] = useState(false)
	const refresh = async (): Promise<void> => {
		if (!onlineManager.isOnline()) return
		setRefreshing(true)
		try {
			await refetch()
		} finally {
			setRefreshing(false)
		}
	}
	return { refreshing, refresh }
}
