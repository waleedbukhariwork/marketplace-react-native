import { useEffect, useEffectEvent, useRef } from 'react'

import { useAuth } from '../providers/AuthProvider'

/**
 * Calls `onSignOut` when a signed-in session ends (sign-out or an expired session), never on a
 * launch that starts signed out. Mounted at the root, which decides what a session end clears.
 */
export function useOnSignOut(onSignOut: () => void): void {
	const userId = useAuth().user?.id ?? null
	const previousUserId = useRef(userId)
	const notify = useEffectEvent(onSignOut)

	useEffect(() => {
		const was = previousUserId.current
		previousUserId.current = userId
		if (was !== null && userId === null) notify()
	}, [userId])
}
