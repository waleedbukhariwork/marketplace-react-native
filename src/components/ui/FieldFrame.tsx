import type { ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'

import { layout, radius, spacing, useThemedStyles, type Theme } from '@/theme'

import { AppText } from './AppText'

export interface FieldFrameProps {
	label: string
	error?: string
	hint?: string
	children: ReactNode
}

/** Label above, control, then the error or hint: the layout every form field shares. */
export function FieldFrame({ label, error, hint, children }: FieldFrameProps) {
	const styles = useThemedStyles(createStyles)
	const helper = error ?? hint
	return (
		<View style={styles.container}>
			<AppText variant='label' importantForAccessibility='no'>
				{label}
			</AppText>
			{children}
			{helper ? (
				<AppText
					variant='caption'
					color={error ? 'danger' : 'textSecondary'}
					accessibilityLiveRegion={error ? 'polite' : 'none'}
				>
					{helper}
				</AppText>
			) : null}
		</View>
	)
}

/** The bordered box a field's control sits in, for its focus, error and disabled states. */
export function useFieldBoxStyle({
	focused = false,
	invalid = false,
	disabled = false,
}: {
	focused?: boolean
	invalid?: boolean
	disabled?: boolean
}): StyleProp<ViewStyle> {
	const styles = useThemedStyles(createStyles)
	return [
		styles.box,
		focused && styles.focused,
		invalid && styles.invalid,
		disabled && styles.disabled,
	]
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		container: { gap: spacing.xs + spacing.xxs },
		box: {
			minHeight: layout.controlHeight,
			flexDirection: 'row',
			alignItems: 'center',
			borderRadius: radius.md,
			borderWidth: 1,
			borderColor: colors.borderStrong,
			backgroundColor: colors.surfaceElevated,
			paddingStart: spacing.lg,
		},
		focused: { borderColor: colors.focus, borderWidth: 1.5 },
		invalid: { borderColor: colors.danger },
		disabled: { opacity: 0.6 },
	})
