import { Stack } from 'expo-router'

import { useStackScreenOptions } from '@/components/shared/useStackScreenOptions'

export default function AuthLayout() {
	const screenOptions = useStackScreenOptions()
	return (
		<Stack screenOptions={screenOptions}>
			<Stack.Screen name='welcome' options={{ headerShown: false }} />
			<Stack.Screen name='sign-in' />
			<Stack.Screen name='sign-up' />
			<Stack.Screen name='verify-email' />
			<Stack.Screen name='forgot-password' />
			<Stack.Screen name='reset-password' />
		</Stack>
	)
}
