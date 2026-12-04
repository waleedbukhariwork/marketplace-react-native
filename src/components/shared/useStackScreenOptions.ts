import type { NativeStackNavigationOptions } from 'expo-router'
import { useMemo } from 'react'

import { useTheme } from '@/theme'

/** Opaque on purpose: iOS 26 headers are transparent and let content slide under the bar. */
export function useStackScreenOptions(): NativeStackNavigationOptions {
	const { colors } = useTheme()
	return useMemo(
		() => ({
			title: '',
			headerTransparent: false,
			headerStyle: { backgroundColor: colors.background },
			headerTintColor: colors.textPrimary,
			headerShadowVisible: false,
			headerBackButtonDisplayMode: 'minimal',
			contentStyle: { backgroundColor: colors.background },
		}),
		[colors],
	)
}

/** Overrides for a screen over black media: the bar, its items and the content stay dark. */
export function useMediaScreenOptions(): NativeStackNavigationOptions {
	const { colors } = useTheme()
	return useMemo(
		() => ({
			headerStyle: { backgroundColor: colors.media },
			// Also the title's colour; `dark` gives the iOS bar's own items the dark appearance.
			headerTintColor: colors.onMedia,
			headerUserInterfaceStyle: 'dark',
			contentStyle: { backgroundColor: colors.media },
		}),
		[colors],
	)
}
