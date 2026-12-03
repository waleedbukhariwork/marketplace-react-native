import { StyleSheet, View, type ViewProps } from 'react-native'

import { radius, spacing, useThemedStyles, type Theme } from '@/theme'

export type NoticeProps = ViewProps

/** A highlighted block for something the buyer must notice before going on. */
export function Notice({ style, ...props }: NoticeProps) {
	const styles = useThemedStyles(createStyles)
	return <View style={[styles.notice, style]} {...props} />
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		notice: {
			gap: spacing.sm,
			padding: spacing.lg,
			borderRadius: radius.md,
			backgroundColor: colors.warningSubtle,
		},
	})
