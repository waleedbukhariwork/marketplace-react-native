import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { AppText, Button } from '@/components/ui'
import { spacing, useThemedStyles, type Theme } from '@/theme'

export interface CheckoutSectionProps {
	title: string
	action?: { label: string; accessibilityLabel?: string; onPress: () => void }
	children: ReactNode
}

/** One numbered step of the one-page checkout. */
export function CheckoutSection({ title, action, children }: CheckoutSectionProps) {
	const styles = useThemedStyles(createStyles)
	return (
		<View style={styles.section}>
			<View style={styles.heading}>
				<AppText variant='headline' accessibilityRole='header' style={styles.title}>
					{title}
				</AppText>
				{action ? (
					<Button
						label={action.label}
						accessibilityLabel={action.accessibilityLabel}
						variant='ghost'
						fullWidth={false}
						onPress={action.onPress}
					/>
				) : null}
			</View>
			{children}
		</View>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		section: {
			gap: spacing.sm,
			paddingVertical: spacing.lg,
			borderBottomWidth: StyleSheet.hairlineWidth,
			borderBottomColor: colors.border,
		},
		heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
		title: { flex: 1 },
	})
