import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { radius, spacing, useThemedStyles, type Theme } from '@/theme'

/** The bordered card the product page groups its facts in (delivery, trust, seller). */
export function InfoCard({ children }: { children: ReactNode }) {
	const styles = useThemedStyles(createStyles)
	return <View style={styles.card}>{children}</View>
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		card: {
			gap: spacing.md,
			padding: spacing.lg,
			borderRadius: radius.lg,
			borderWidth: StyleSheet.hairlineWidth * 2,
			borderColor: colors.border,
			backgroundColor: colors.background,
		},
	})
