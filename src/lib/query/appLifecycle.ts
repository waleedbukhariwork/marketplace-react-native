import NetInfo from '@react-native-community/netinfo'
import { focusManager, onlineManager } from '@tanstack/react-query'
import { AppState, Platform } from 'react-native'

/**
 * Connects TanStack Query to native app state: refetch stale data when the app returns to the
 * foreground, and pause/resume queries with connectivity. Web keeps the library defaults.
 */
export function connectQueryLifecycle(): void {
	if (Platform.OS === 'web') return

	focusManager.setEventListener((setFocused) => {
		const subscription = AppState.addEventListener('change', (state) =>
			setFocused(state === 'active'),
		)
		return () => subscription.remove()
	})

	onlineManager.setEventListener((setOnline) =>
		NetInfo.addEventListener((state) => setOnline(state.isConnected !== false)),
	)
}
