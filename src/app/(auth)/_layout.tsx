import { Stack } from 'expo-router'

import { useStackScreenOptions } from '@/components/shared/useStackScreenOptions'
import { AuthModalCloseButton } from '@/features/auth/components/AuthModalCloseButton'
import { useAuthModal } from '@/features/auth/hooks/useAuthModal'

// Presented as a modal over the shop. The first screen gets a close button; later ones go back.
export default function AuthLayout() {
	const stackOptions = useStackScreenOptions()
	const { close } = useAuthModal()
	return (
		<Stack
			screenOptions={({ route, navigation }) =>
				navigation.getState()?.routes[0]?.key === route.key
					? { ...stackOptions, headerLeft: () => <AuthModalCloseButton onPress={close} /> }
					: stackOptions
			}
		>
			<Stack.Screen name='sign-in' />
			<Stack.Screen name='sign-up' />
			<Stack.Screen name='verify-email' />
			<Stack.Screen name='forgot-password' />
			<Stack.Screen name='reset-password' />
		</Stack>
	)
}
