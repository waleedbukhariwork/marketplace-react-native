import {
	ActivityIndicator,
	Pressable,
	StyleSheet,
	View,
	type PressableProps,
	type StyleProp,
	type ViewStyle,
} from 'react-native'

import { layout, motion, radius, spacing, useThemedStyles, type Theme } from '@/theme'

import { AppText } from './AppText'

type ButtonVariant = 'primary' | 'secondary' | 'ghost'

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
	label: string
	variant?: ButtonVariant
	loading?: boolean
	fullWidth?: boolean
	style?: StyleProp<ViewStyle>
}

export function Button({
	label,
	variant = 'primary',
	loading = false,
	disabled,
	fullWidth = true,
	accessibilityLabel,
	style,
	...rest
}: ButtonProps) {
	const styles = useThemedStyles(createStyles)
	const isDisabled = Boolean(disabled) || loading
	const textColor = variant === 'primary' ? 'onPrimary' : 'primary'

	return (
		<Pressable
			accessibilityRole='button'
			accessibilityLabel={accessibilityLabel ?? label}
			accessibilityState={{ disabled: isDisabled, busy: loading }}
			disabled={isDisabled}
			style={({ pressed }) => [
				styles.base,
				styles[variant],
				fullWidth && styles.fullWidth,
				pressed && styles[`${variant}Pressed`],
				isDisabled && styles.disabled,
				style,
			]}
			{...rest}
		>
			<View style={styles.content}>
				{loading ? (
					<ActivityIndicator
						testID='button-spinner'
						color={variant === 'primary' ? styles.onPrimary.color : styles.primaryText.color}
					/>
				) : (
					<AppText variant='bodyStrong' color={textColor} numberOfLines={1}>
						{label}
					</AppText>
				)}
			</View>
		</Pressable>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		base: {
			minHeight: layout.controlHeight,
			paddingHorizontal: spacing.xl,
			borderRadius: radius.md,
			alignItems: 'center',
			justifyContent: 'center',
		},
		fullWidth: { alignSelf: 'stretch' },
		content: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
		primary: { backgroundColor: colors.primary },
		primaryPressed: { backgroundColor: colors.primaryPressed },
		secondary: {
			backgroundColor: colors.background,
			borderWidth: StyleSheet.hairlineWidth * 2,
			borderColor: colors.borderStrong,
		},
		secondaryPressed: { backgroundColor: colors.surface },
		ghost: { backgroundColor: 'transparent', minHeight: layout.minTouchTarget },
		ghostPressed: { opacity: motion.pressedOpacity },
		disabled: { opacity: motion.disabledOpacity },
		onPrimary: { color: colors.onPrimary },
		primaryText: { color: colors.primary },
	})
