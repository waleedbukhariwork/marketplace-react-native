import { StyleSheet, View } from 'react-native'

import { radius, spacing, useThemedStyles, type Theme } from '@/theme'

import { AppText, type AppTextProps } from './AppText'

export type BadgeTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger'

export interface BadgeProps {
	label: string
	tone?: BadgeTone
	testID?: string
}

const TEXT_COLOR: Record<BadgeTone, NonNullable<AppTextProps['color']>> = {
	neutral: 'textSecondary',
	primary: 'primary',
	success: 'success',
	warning: 'warning',
	danger: 'danger',
}

/** Short, non-interactive status label (e.g. "PTA approved", "Shipped"). */
export function Badge({ label, tone = 'neutral', testID }: BadgeProps) {
	const styles = useThemedStyles(createStyles)
	return (
		<View style={[styles.base, styles[tone]]} testID={testID}>
			<AppText variant='captionStrong' color={TEXT_COLOR[tone]} numberOfLines={1}>
				{label}
			</AppText>
		</View>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		base: {
			alignSelf: 'flex-start',
			paddingHorizontal: spacing.sm,
			paddingVertical: spacing.xxs,
			borderRadius: radius.sm,
		},
		neutral: { backgroundColor: colors.surface },
		primary: { backgroundColor: colors.primarySubtle },
		success: { backgroundColor: colors.successSubtle },
		warning: { backgroundColor: colors.warningSubtle },
		danger: { backgroundColor: colors.dangerSubtle },
	})
