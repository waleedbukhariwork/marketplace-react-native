import { Children, Fragment, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { radius, spacing, useThemedStyles, type Theme } from '@/theme'

import { SectionHeader, type SectionHeaderProps } from './SectionHeader'

export interface SettingsSectionProps {
	title: string
	action?: SectionHeaderProps['action']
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
			<SectionHeader title={title} action={action} />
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
