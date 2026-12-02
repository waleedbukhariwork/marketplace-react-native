import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import {
	Pressable,
	StyleSheet,
	View,
	type PressableProps,
	type StyleProp,
	type ViewStyle,
} from 'react-native'

import { formatBadgeCount } from '@/i18n'
import { layout, motion, radius, spacing, useThemedStyles, type Theme } from '@/theme'

import { AppText } from './AppText'

type IconButtonTone = 'default' | 'primary' | 'danger'

export interface IconButtonProps extends Omit<
	PressableProps,
	'children' | 'style' | 'accessibilityLabel'
> {
	icon: SymbolViewProps['name']
	/** Required: the button has no visible text. Include the count when `badgeCount` is set. */
	accessibilityLabel: string
	tone?: IconButtonTone
	badgeCount?: number
	style?: StyleProp<ViewStyle>
}

export function IconButton({
	icon,
	accessibilityLabel,
	tone = 'default',
	badgeCount,
	disabled,
	style,
	...rest
}: IconButtonProps) {
	const styles = useThemedStyles(createStyles)
	const isDisabled = Boolean(disabled)
	const count = badgeCount && badgeCount > 0 ? Math.trunc(badgeCount) : 0

	return (
		<Pressable
			{...rest}
			accessibilityRole='button'
			accessibilityLabel={accessibilityLabel}
			accessibilityState={{ ...rest.accessibilityState, disabled: isDisabled }}
			disabled={isDisabled}
			style={({ pressed }) => [
				styles.base,
				pressed && styles.pressed,
				isDisabled && styles.disabled,
				style,
			]}
		>
			<SymbolView name={icon} size={layout.iconSize.md} tintColor={styles[tone].color} />
			{count > 0 ? (
				// Visual only: the count belongs in `accessibilityLabel`.
				<View style={styles.badge} accessibilityElementsHidden importantForAccessibility='no'>
					<AppText variant='captionStrong' color='onPrimary' maxFontSizeMultiplier={1.2}>
						{formatBadgeCount(count)}
					</AppText>
				</View>
			) : null}
		</Pressable>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		base: {
			width: layout.minTouchTarget,
			height: layout.minTouchTarget,
			alignItems: 'center',
			justifyContent: 'center',
			borderRadius: radius.pill,
		},
		pressed: { opacity: motion.pressedOpacity },
		disabled: { opacity: motion.disabledOpacity },
		default: { color: colors.textPrimary },
		primary: { color: colors.primary },
		danger: { color: colors.danger },
		badge: {
			position: 'absolute',
			top: spacing.xs,
			end: spacing.xxs,
			minWidth: layout.counterBadgeSize,
			height: layout.counterBadgeSize,
			paddingHorizontal: spacing.xs,
			borderRadius: radius.pill,
			alignItems: 'center',
			justifyContent: 'center',
			backgroundColor: colors.primary,
		},
	})
