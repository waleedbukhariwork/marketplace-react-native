import { Stack } from 'expo-router'

import { useStackScreenOptions } from '@/components/shared/useStackScreenOptions'
import { useAppRoute } from '@/features/auth/hooks/useAppRoute'

// Every group needs its own anchor, or one group's root outranks the current tab's (Expo Router).
export const unstable_settings = {
	home: { anchor: 'index' },
	wishlist: { anchor: 'wishlist' },
	cart: { anchor: 'cart' },
	account: { anchor: 'account' },
}

const TAB_ROOTS: Record<string, string> = {
	'(home)': 'index',
	'(wishlist)': 'wishlist',
	'(cart)': 'cart',
	'(account)': 'account',
}

/** One stack per tab, so the tab bar stays while browsing; shared screens open in the current tab. */
export default function TabStackLayout({ segment }: { segment: string }) {
	const screenOptions = useStackScreenOptions()
	const route = useAppRoute()
	return (
		<Stack screenOptions={screenOptions}>
			<Stack.Screen name={TAB_ROOTS[segment] ?? 'index'} options={{ headerShown: false }} />
			<Stack.Screen name='categories' />
			{segment === '(account)' ? (
				// Account-only screens. UX only: their data is RLS-protected.
				<Stack.Protected guard={route === 'customer'}>
					<Stack.Screen name='orders/index' />
					<Stack.Screen name='orders/[id]' />
					<Stack.Screen name='addresses/index' />
					<Stack.Screen name='account/profile' />
					<Stack.Screen name='account/security' />
					<Stack.Screen name='account/notifications' />
					<Stack.Screen name='account/delete' />
				</Stack.Protected>
			) : null}
		</Stack>
	)
}
