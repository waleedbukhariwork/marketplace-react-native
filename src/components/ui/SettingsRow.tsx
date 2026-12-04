import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import { Pressable, StyleSheet, View } from 'react-native'

import { copy, formatMessage } from '@/i18n'
import { flipInRtl, layout, motion, spacing, useTheme, useThemedStyles, type Theme } from '@/theme'

import { AppText } from './AppText'

export interface SettingsRowProps {
	icon: SymbolViewProps['name']
	label: string
	/** Shown at the end of the row and read after the label. */
	value?: string
	onPress: () => void
	/** Opens a page outside the app: read as a link and drawn with an outward arrow. */
	external?: boolean
	accessibilityHint?: string
	testID?: string
}

const CHEVRON: SymbolViewProps['name'] = {
	ios: 'chevron.forward',
	android: 'chevron_right',
	web: 'chevron_right',
}
const OUTWARD: SymbolViewProps['name'] = {
	ios: 'arrow.up.forward',
	android: 'open_in_new',
	web: 'open_in_new',
}

/** One pressable row of a `SettingsSection`. */
export function SettingsRow({
	icon,
	label,
	value,
	onPress,
	external = false,
	accessibilityHint,
	testID,
}: SettingsRowProps) {
	const styles = useThemedStyles(createStyles)
	const { colors } = useTheme()
	return (
		<Pressable
			accessibilityRole={external ? 'link' : 'button'}
			accessibilityLabel={value ? formatMessage(copy.ui.rowWithValue, { label, value }) : label}
			accessibilityHint={accessibilityHint}
			onPress={onPress}
			testID={testID}
			style={({ pressed }) => [styles.row, pressed && styles.pressed]}
		>
			<SymbolView name={icon} size={layout.iconSize.md} tintColor={colors.textSecondary} />
			<AppText variant='body' style={styles.label}>
				{label}
			</AppText>
			{value ? (
				<AppText variant='callout' color='textSecondary' numberOfLines={1} style={styles.value}>
					{value}
				</AppText>
			) : null}
			<View style={flipInRtl}>
				<SymbolView
					name={external ? OUTWARD : CHEVRON}
					size={layout.iconSize.sm}
					tintColor={colors.textTertiary}
				/>
			</View>
		</Pressable>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		row: {
			minHeight: layout.minTouchTarget,
			flexDirection: 'row',
			alignItems: 'center',
			gap: spacing.md,
			paddingHorizontal: spacing.lg,
			paddingVertical: spacing.md,
			backgroundColor: colors.surface,
		},
		pressed: { opacity: motion.pressedOpacity },
		label: { flex: 1 },
		value: { flexShrink: 1, maxWidth: '50%' },
	})
