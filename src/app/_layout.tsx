import { DarkTheme, DefaultTheme, SplashScreen, Stack, ThemeProvider } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useMemo } from 'react'

import { OfflineBanner } from '@/components/shared/OfflineBanner'
import { appConfig } from '@/config/app'
import { routes } from '@/config/routes'
import { useAccountIntentResume } from '@/features/auth/hooks/useAccountIntentResume'
import { useAppRoute } from '@/features/auth/hooks/useAppRoute'
import { useOnSignOut } from '@/features/auth/hooks/useOnSignOut'
import { useSessionEndResume } from '@/features/auth/hooks/useSessionEndResume'
import { canBrowseShop, isRoutePending } from '@/features/auth/navigation/resolveAppRoute'
import { alertCartError } from '@/features/cart/components/cartFeedback'
import { clearGuestCart } from '@/features/cart/hooks/guestCart'
import { useGuestCartMerge } from '@/features/cart/hooks/guestCartMerge'
import { useCartIntentHandler } from '@/features/cart/hooks/useCart'
import { clearBrowsingHistory } from '@/features/catalog/hooks/browsingHistory'
import { alertWishlistError } from '@/features/wishlist/components/wishlistFeedback'
import { useWishlistIntentHandler } from '@/features/wishlist/hooks/useWishlist'
import { AppProviders } from '@/providers/AppProviders'
import { useTheme } from '@/theme'

export { RootErrorBoundary as ErrorBoundary } from '@/components/shared/RootErrorBoundary'

void SplashScreen.preventAutoHideAsync()

// A deep link straight to an auth screen still opens it as a modal, over the entry route.
export const unstable_settings = { anchor: 'index' }

// Account-only screens a buyer returns to after signing in again when their session expires there.
const RESUME_AFTER_SESSION_END = [routes.shopCheckout] as const

export default function RootLayout() {
	return (
		<AppProviders>
			<RootNavigator />
		</AppProviders>
	)
}

function RootNavigator() {
	const route = useAppRoute()
	const { scheme, colors } = useTheme()
	// Finishes actions guests started before signing in (allow-listed in accountIntent).
	const saveToWishlist = useWishlistIntentHandler(alertWishlistError)
	const addToCart = useCartIntentHandler(alertCartError)
	useAccountIntentResume(route, { saveToWishlist, addToCart })
	useSessionEndResume(route, RESUME_AFTER_SESSION_END)
	// A guest's device cart joins their account cart once they sign in.
	useGuestCartMerge(route)
	// A shared phone must not show the next person what this account searched for and viewed.
	useOnSignOut(clearBrowsingHistory)
	// Device cart lines still waiting to join this account (a failed merge) must never join the
	// next account that signs in on this phone.
	useOnSignOut(clearGuestCart)

	useEffect(() => {
		if (!isRoutePending(route)) SplashScreen.hide()
	}, [route])

	useEffect(() => {
		const timer = setTimeout(() => SplashScreen.hide(), appConfig.splash.maxVisibleMs)
		return () => clearTimeout(timer)
	}, [])

	const navigationTheme = useMemo(() => {
		const base = scheme === 'dark' ? DarkTheme : DefaultTheme
		return {
			...base,
			colors: {
				...base.colors,
				primary: colors.primary,
				background: colors.background,
				card: colors.background,
				text: colors.textPrimary,
				border: colors.border,
			},
		}
	}, [scheme, colors])

	// UX only; authorization is enforced by RLS. The shop (with auth as a modal over it) is shared
	// by guests and customers; every other area is exclusive.
	return (
		<ThemeProvider value={navigationTheme}>
			<StatusBar style='auto' />
			<Stack screenOptions={{ headerShown: false }}>
				<Stack.Screen name='index' />
				<Stack.Protected guard={canBrowseShop(route)}>
					<Stack.Screen name='shop' />
					<Stack.Screen name='(auth)' options={{ presentation: 'modal' }} />
				</Stack.Protected>
				<Stack.Protected guard={route === 'recovery'}>
					<Stack.Screen name='(recovery)' />
				</Stack.Protected>
				<Stack.Protected guard={route === 'vendor'}>
					<Stack.Screen name='vendor' />
				</Stack.Protected>
				<Stack.Protected guard={route === 'account_issue'}>
					<Stack.Screen name='account-issue' />
				</Stack.Protected>
				<Stack.Screen name='+not-found' />
			</Stack>
			<OfflineBanner />
		</ThemeProvider>
	)
}
