import { useState, type ComponentRef, type ReactNode, type Ref } from 'react'
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native'

import { layout, radius, spacing, typography, useTheme, useThemedStyles, type Theme } from '@/theme'

import { AppText } from './AppText'

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
	label: string
	error?: string
	hint?: string
	trailingAccessory?: ReactNode
	ref?: Ref<ComponentRef<typeof TextInput>>
}

export function TextField({
	label,
	error,
	hint,
	trailingAccessory,
	onFocus,
	onBlur,
	editable = true,
	ref,
	...inputProps
}: TextFieldProps) {
	const { colors } = useTheme()
	const styles = useThemedStyles(createStyles)
	const [focused, setFocused] = useState(false)
	const helper = error ?? hint

	return (
		<View style={styles.container}>
			<AppText variant='label' importantForAccessibility='no'>
				{label}
			</AppText>
			<View
				style={[
					styles.field,
					focused && styles.fieldFocused,
					Boolean(error) && styles.fieldError,
					!editable && styles.fieldDisabled,
				]}
			>
				<TextInput
					ref={ref}
					accessibilityLabel={label}
					accessibilityHint={helper}
					aria-invalid={Boolean(error)}
					placeholderTextColor={colors.textTertiary}
					selectionColor={colors.primary}
					editable={editable}
					maxFontSizeMultiplier={1.6}
					style={styles.input}
					onFocus={(event) => {
						setFocused(true)
						onFocus?.(event)
					}}
					onBlur={(event) => {
						setFocused(false)
						onBlur?.(event)
					}}
					{...inputProps}
				/>
				{trailingAccessory}
			</View>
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

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		container: { gap: spacing.xs + spacing.xxs },
		field: {
			minHeight: layout.controlHeight,
			flexDirection: 'row',
			alignItems: 'center',
			borderRadius: radius.md,
			borderWidth: 1,
			borderColor: colors.borderStrong,
			backgroundColor: colors.surfaceElevated,
			paddingStart: spacing.lg,
		},
		fieldFocused: { borderColor: colors.focus, borderWidth: 1.5 },
		fieldError: { borderColor: colors.danger },
		fieldDisabled: { opacity: 0.6 },
		input: {
			flex: 1,
			...typography.body,
			color: colors.textPrimary,
			paddingVertical: spacing.md,
			paddingEnd: spacing.lg,
		},
	})
