import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import {
	Pressable,
	StyleSheet,
	type AccessibilityRole,
	type AccessibilityState,
} from 'react-native'

import { copy, formatMessage } from '@/i18n'
import { layout, motion, radius, spacing, useThemedStyles, type Theme } from '@/theme'

import { AppText } from './AppText'

const HIT_SLOP = (layout.minTouchTarget - layout.chipHeight) / 2

export interface ChipProps {
	label: string
	onPress: () => void
	selected?: boolean
	/** `multiple` announces a checkbox, `single` a radio button; omit for a plain action chip. */
	selection?: 'multiple' | 'single'
	/** Still pressable (to explain why), but drawn and announced as unavailable. */
	unavailable?: boolean
	/** An applied filter: shows a remove mark and is announced as "Remove …". */
	removable?: boolean
	/** Leading icon for an action chip. */
	icon?: SymbolViewProps['name']
	accessibilityHint?: string
	testID?: string
}

function roleFor(selection: ChipProps['selection']): AccessibilityRole {
	if (selection === 'multiple') return 'checkbox'
	if (selection === 'single') return 'radio'
	return 'button'
}

export function Chip({
	label,
	onPress,
	selected = false,
	selection,
	unavailable = false,
	removable = false,
	icon,
	accessibilityHint,
	testID,
}: ChipProps) {
	const styles = useThemedStyles(createStyles)
	const isActive = selected || removable

	const accessibilityLabel = removable
		? formatMessage(copy.ui.removeChip, { label })
		: unavailable
			? formatMessage(copy.ui.chipUnavailable, { label })
			: label
	const accessibilityState: AccessibilityState = selection ? { checked: selected } : { selected }

	return (
		<Pressable
			accessibilityRole={roleFor(selection)}
			accessibilityLabel={accessibilityLabel}
			accessibilityHint={accessibilityHint}
			accessibilityState={accessibilityState}
			hitSlop={HIT_SLOP}
			onPress={onPress}
			testID={testID}
			style={({ pressed }) => [
				styles.base,
				isActive && styles.active,
				unavailable && styles.unavailable,
				pressed && styles.pressed,
			]}
		>
			{icon ? (
				<SymbolView
					name={icon}
					size={layout.iconSize.sm}
					tintColor={isActive ? styles.activeIcon.color : styles.icon.color}
				/>
			) : null}
			<AppText
				variant='label'
				color={isActive ? 'primary' : unavailable ? 'textSecondary' : 'textPrimary'}
				numberOfLines={1}
			>
				{label}
			</AppText>
			{removable ? (
				<SymbolView
					name={{ ios: 'xmark', android: 'close', web: 'close' }}
					size={layout.iconSize.sm}
					tintColor={styles.activeIcon.color}
				/>
			) : null}
		</Pressable>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		base: {
			minHeight: layout.chipHeight,
			flexDirection: 'row',
			alignItems: 'center',
			alignSelf: 'flex-start',
			gap: spacing.xs,
			paddingHorizontal: spacing.md,
			borderRadius: radius.pill,
			borderWidth: StyleSheet.hairlineWidth * 2,
			borderColor: colors.borderStrong,
			backgroundColor: colors.background,
		},
		active: { borderColor: colors.primary, backgroundColor: colors.primarySubtle },
		unavailable: { borderStyle: 'dashed' },
		pressed: { opacity: motion.pressedOpacity },
		activeIcon: { color: colors.primary },
		icon: { color: colors.textPrimary },
	})
