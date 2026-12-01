import { useMemo } from 'react'
import { useColorScheme } from 'react-native'

import { colors, type ColorScheme, type ThemeColors } from './tokens'

export interface Theme {
	scheme: ColorScheme
	colors: ThemeColors
}

export function useTheme(): Theme {
	const scheme: ColorScheme = useColorScheme() === 'dark' ? 'dark' : 'light'
	return useMemo(() => ({ scheme, colors: colors[scheme] }), [scheme])
}

/** Memoised per color scheme: `const styles = useThemedStyles(createStyles)`. */
export function useThemedStyles<T>(factory: (theme: Theme) => T): T {
	const theme = useTheme()
	return useMemo(() => factory(theme), [factory, theme])
}
