import { Stack } from 'expo-router'

import { useStackScreenOptions } from '@/components/shared/useStackScreenOptions'
import { useAppRoute } from '@/features/auth/hooks/useAppRoute'

// Deep links into a shop screen open with the tabs underneath, so back always has somewhere to go.
export const unstable_settings = { anchor: '(tabs)' }

export default function ShopLayout() {
	const screenOptions = useStackScreenOptions()
	const route = useAppRoute()
	return (
		<Stack screenOptions={screenOptions}>
			<Stack.Screen name='(tabs)' options={{ headerShown: false }} />
			<Stack.Screen name='categories' />
			{/* Account-only screens. UX only: their data is RLS-protected. */}
			<Stack.Protected guard={route === 'customer'}>
				<Stack.Screen name='checkout' />
				<Stack.Screen name='order-placed/[id]' />
				<Stack.Screen name='orders/index' />
				<Stack.Screen name='orders/[id]' />
				<Stack.Screen name='addresses/index' />
				<Stack.Screen name='addresses/new' options={{ presentation: 'modal' }} />
				<Stack.Screen name='addresses/[id]' options={{ presentation: 'modal' }} />
				<Stack.Screen name='account/profile' />
				<Stack.Screen name='account/security' />
				<Stack.Screen name='account/notifications' />
				<Stack.Screen name='account/delete' />
			</Stack.Protected>
		</Stack>
	)
}
