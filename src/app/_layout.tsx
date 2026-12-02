import { DarkTheme, DefaultTheme, SplashScreen, Stack, ThemeProvider } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useMemo } from 'react'

import { OfflineBanner } from '@/components/shared/OfflineBanner'
import { appConfig } from '@/config/app'
import { useAppRoute } from '@/features/auth/hooks/useAppRoute'
import { AppProviders } from '@/providers/AppProviders'
import { useTheme } from '@/theme'

export { RootErrorBoundary as ErrorBoundary } from '@/components/shared/RootErrorBoundary'

void SplashScreen.preventAutoHideAsync()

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

	useEffect(() => {
		if (route !== 'loading') SplashScreen.hide()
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

	// UX only; authorization is enforced by RLS. Exactly one area is enabled at a time.
	return (
		<ThemeProvider value={navigationTheme}>
			<StatusBar style='auto' />
			<Stack screenOptions={{ headerShown: false }}>
				<Stack.Screen name='index' />
				<Stack.Protected guard={route === 'auth'}>
					<Stack.Screen name='(auth)' />
				</Stack.Protected>
				<Stack.Protected guard={route === 'recovery'}>
					<Stack.Screen name='(recovery)' />
				</Stack.Protected>
				<Stack.Protected guard={route === 'customer'}>
					<Stack.Screen name='customer' />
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
