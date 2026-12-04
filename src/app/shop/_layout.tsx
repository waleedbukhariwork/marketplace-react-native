import { Stack } from 'expo-router'

import {
	useMediaScreenOptions,
	useStackScreenOptions,
} from '@/components/shared/useStackScreenOptions'
import { useAppRoute } from '@/features/auth/hooks/useAppRoute'

// Deep links into a shop screen open with the tabs underneath, so back always has somewhere to go.
export const unstable_settings = { anchor: '(tabs)' }

/** The tabs, with full-screen photos, checkout and its address forms above them. */
export default function ShopLayout() {
	const screenOptions = useStackScreenOptions()
	const mediaOptions = useMediaScreenOptions()
	const route = useAppRoute()
	return (
		<Stack screenOptions={screenOptions}>
			<Stack.Screen name='(tabs)' options={{ headerShown: false }} />
			{/* Keeps the native header: its close item is the viewer's only way out (ADR-051). */}
			<Stack.Screen
				name='p/[slug]/photos'
				options={{
					...mediaOptions,
					presentation: 'fullScreenModal',
					animation: 'fade',
					headerShown: true,
				}}
			/>
			{/* Account-only screens. UX only: their data is RLS-protected. */}
			<Stack.Protected guard={route === 'customer'}>
				<Stack.Screen name='checkout' />
				<Stack.Screen name='order-placed/[id]' />
				<Stack.Screen name='addresses/new' options={{ presentation: 'modal' }} />
				<Stack.Screen name='addresses/[id]' options={{ presentation: 'modal' }} />
			</Stack.Protected>
		</Stack>
	)
}
