import { Text, type TextProps } from 'react-native'

import { typography, useTheme, type ThemeColors, type TypographyVariant } from '@/theme'

type TextColor = Extract<
	keyof ThemeColors,
	| 'textPrimary'
	| 'textSecondary'
	| 'textTertiary'
	| 'primary'
	| 'danger'
	| 'success'
	| 'warning'
	| 'onPrimary'
>

export interface AppTextProps extends TextProps {
	variant?: TypographyVariant
	color?: TextColor
	// Physical left/right is deliberately not offered: text follows the reading direction.
	align?: 'center'
}

export function AppText({
	variant = 'body',
	color = 'textPrimary',
	align,
	style,
	...rest
}: AppTextProps) {
	const { colors } = useTheme()
	return (
		<Text
			maxFontSizeMultiplier={1.6}
			{...rest}
			style={[typography[variant], { color: colors[color] }, align && { textAlign: align }, style]}
		/>
	)
}
