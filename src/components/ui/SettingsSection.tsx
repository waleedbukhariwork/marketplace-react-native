import { Children, Fragment, type ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { layout, motion, radius, spacing, useThemedStyles, type Theme } from '@/theme'

import { AppText } from './AppText'

export interface SettingsSectionProps {
	title: string
	/** A button beside the title, such as "See all"; name it fully when the label is short. */
	action?: { label: string; accessibilityLabel?: string; onPress: () => void }
	/** Usually `SettingsRow`s; `null` children are skipped, so rows can be conditional. */
	children: ReactNode
}

/** A titled group of rows in one card, with a hairline between rows. Renders nothing when empty. */
export function SettingsSection({ title, action, children }: SettingsSectionProps) {
	const styles = useThemedStyles(createStyles)
	const rows = Children.toArray(children)
	if (rows.length === 0) return null

	return (
		<View style={styles.section}>
			<View style={styles.header}>
				<AppText variant='headline' accessibilityRole='header' style={styles.title}>
					{title}
				</AppText>
				{action ? (
					<Pressable
						accessibilityRole='button'
						accessibilityLabel={action.accessibilityLabel ?? action.label}
						onPress={action.onPress}
						style={({ pressed }) => [styles.action, pressed && styles.pressed]}
					>
						<AppText variant='label' color='primary'>
							{action.label}
						</AppText>
					</Pressable>
				) : null}
			</View>
			<View style={styles.card}>
				{rows.map((row, index) => (
					<Fragment key={index}>
						{index > 0 ? <View style={styles.separator} /> : null}
						{row}
					</Fragment>
				))}
			</View>
		</View>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		section: { gap: spacing.sm },
		header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
		title: { flex: 1 },
		action: { minHeight: layout.minTouchTarget, justifyContent: 'center' },
		pressed: { opacity: motion.pressedOpacity },
		card: {
			overflow: 'hidden',
			borderRadius: radius.md,
			borderWidth: StyleSheet.hairlineWidth,
			borderColor: colors.border,
			backgroundColor: colors.surface,
		},
		separator: {
			height: StyleSheet.hairlineWidth,
			marginStart: spacing.lg,
			backgroundColor: colors.border,
		},
	})
