import { Stack } from 'expo-router'

import { useStackScreenOptions } from '@/components/shared/useStackScreenOptions'

// A recovery session may only choose a new password: no way back into the auth screens.
export default function RecoveryLayout() {
	const screenOptions = useStackScreenOptions()
	return (
		<Stack screenOptions={{ ...screenOptions, headerBackVisible: false, gestureEnabled: false }}>
			<Stack.Screen name='new-password' />
		</Stack>
	)
}
