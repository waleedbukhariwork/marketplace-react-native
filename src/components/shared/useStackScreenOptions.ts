import type { NativeStackNavigationOptions } from 'expo-router'
import { useMemo } from 'react'

import { useTheme } from '@/theme'

/**
 * Header options for every stack that shows a native header.
 * iOS 26 makes headers transparent by default, letting content slide under the bar;
 * an explicit opaque header keeps content below it on every platform and OS version.
 */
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
