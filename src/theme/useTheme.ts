import { use, useMemo } from 'react'
import { useColorScheme } from 'react-native'

import { ColorSchemeOverride } from './ColorSchemeScope'
import { colors, type ColorScheme, type ThemeColors } from './tokens'

export interface Theme {
	scheme: ColorScheme
	colors: ThemeColors
}

/** The system scheme's theme, unless a `ColorSchemeScope` above sets one. */
export function useTheme(): Theme {
	const system: ColorScheme = useColorScheme() === 'dark' ? 'dark' : 'light'
	const scheme = use(ColorSchemeOverride) ?? system
	return useMemo(() => ({ scheme, colors: colors[scheme] }), [scheme])
}

/** Memoised per color scheme: `const styles = useThemedStyles(createStyles)`. */
export function useThemedStyles<T>(factory: (theme: Theme) => T): T {
	const theme = useTheme()
	return useMemo(() => factory(theme), [factory, theme])
}
