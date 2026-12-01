import { onlineManager } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'

// Server rendering (web) has no connectivity signal: assume online, then the client corrects it.
const getServerSnapshot = () => true

export function useIsOnline(): boolean {
	return useSyncExternalStore(
		(onChange) => onlineManager.subscribe(onChange),
		() => onlineManager.isOnline(),
		getServerSnapshot,
	)
}
