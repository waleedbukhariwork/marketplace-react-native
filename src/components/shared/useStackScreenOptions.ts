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
