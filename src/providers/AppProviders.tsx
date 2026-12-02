import { QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { StyleSheet } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'

import { AuthProvider } from '@/features/auth/providers/AuthProvider'
import { connectQueryLifecycle } from '@/lib/query/appLifecycle'
import { createQueryClient } from '@/lib/query/queryClient'

// Order matters: AuthProvider clears the query cache on sign-out. Expo Router provides safe areas.
export function AppProviders({ children }: { children: ReactNode }) {
	const [queryClient] = useState(createQueryClient)

	useEffect(connectQueryLifecycle, [])

	return (
		<GestureHandlerRootView style={styles.root}>
			<QueryClientProvider client={queryClient}>
				<AuthProvider>{children}</AuthProvider>
			</QueryClientProvider>
		</GestureHandlerRootView>
	)
}

const styles = StyleSheet.create({ root: { flex: 1 } })
