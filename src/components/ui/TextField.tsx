import { useState, type ComponentRef, type ReactNode, type Ref } from 'react'
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native'

import { inputTypography, spacing, useTheme, useThemedStyles, type Theme } from '@/theme'

import { FieldFrame, useFieldBoxStyle } from './FieldFrame'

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
	const box = useFieldBoxStyle({ focused, invalid: Boolean(error), disabled: !editable })

	return (
		<FieldFrame label={label} error={error} hint={hint}>
			<View style={box}>
				<TextInput
					ref={ref}
					accessibilityLabel={label}
					accessibilityHint={error ?? hint}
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
		</FieldFrame>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		input: {
			flex: 1,
			...inputTypography,
			color: colors.textPrimary,
			paddingVertical: spacing.md,
			paddingEnd: spacing.lg,
		},
	})
