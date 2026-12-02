import { useState, type ComponentRef, type Ref } from 'react'
import { Platform, StyleSheet, TextInput, View } from 'react-native'

import { copy, formatMessage } from '@/i18n'
import { layout, radius, spacing, typography, useThemedStyles, type Theme } from '@/theme'

import { AppText } from './AppText'

// Bounds what a paste can put into the field before it is reduced to digits.
const MAX_RAW_LENGTH = 32

/** Keeps the digits of pasted or autofilled text ("482 915", "482-915") and drops any excess. */
export function sanitizeCode(raw: string, length: number): string {
	return raw.replace(/\D/g, '').slice(0, length)
}

export interface OtpInputProps {
	label: string
	value: string
	onChangeText: (code: string) => void
	length: number
	/** Called once when the code becomes complete by typing, pasting or AutoFill. */
	onComplete?: (code: string) => void
	onBlur?: () => void
	error?: string
	editable?: boolean
	autoFocus?: boolean
	testID?: string
	ref?: Ref<ComponentRef<typeof TextInput>>
}

/**
 * One real TextInput laid transparently over N digit cells: system AutoFill, paste and the
 * screen reader all see a single field, and a tap anywhere on the cells lands on it.
 */
export function OtpInput({
	label,
	value,
	onChangeText,
	length,
	onComplete,
	onBlur,
	error,
	editable = true,
	autoFocus = false,
	testID,
	ref,
}: OtpInputProps) {
	const styles = useThemedStyles(createStyles)
	const [focused, setFocused] = useState(false)
	const activeIndex = Math.min(value.length, length - 1)
	const showCaret = focused && editable && value.length < length

	const handleChange = (raw: string) => {
		const next = sanitizeCode(raw, length)
		onChangeText(next)
		if (next.length === length && value.length < length) onComplete?.(next)
	}

	return (
		<View style={styles.container}>
			<AppText variant='label' importantForAccessibility='no' accessibilityElementsHidden>
				{label}
			</AppText>
			<View style={styles.row}>
				<View
					style={styles.cells}
					importantForAccessibility='no-hide-descendants'
					accessibilityElementsHidden
				>
					{Array.from({ length }, (_, index) => {
						const isActive = focused && editable && index === activeIndex
						return (
							<View
								key={index}
								testID={`otp-cell-${index}`}
								style={[
									styles.cell,
									isActive && styles.cellActive,
									Boolean(error) && styles.cellError,
									!editable && styles.cellDisabled,
								]}
							>
								<AppText variant='title'>{value[index] ?? ''}</AppText>
								{showCaret && index === activeIndex ? <View style={styles.caret} /> : null}
							</View>
						)
					})}
				</View>
				<TextInput
					ref={ref}
					testID={testID}
					value={value}
					onChangeText={handleChange}
					selection={{ start: value.length, end: value.length }}
					editable={editable}
					autoFocus={autoFocus}
					keyboardType='number-pad'
					autoComplete={Platform.select({ android: 'email-otp', default: 'one-time-code' })}
					autoCorrect={false}
					spellCheck={false}
					maxLength={MAX_RAW_LENGTH}
					caretHidden
					selectionColor='transparent'
					accessibilityLabel={formatMessage(copy.common.codeFieldDescription, { label, length })}
					accessibilityHint={error}
					aria-invalid={Boolean(error)}
					onFocus={() => setFocused(true)}
					onBlur={() => {
						setFocused(false)
						onBlur?.()
					}}
					style={styles.input}
				/>
			</View>
			{error ? (
				<AppText variant='caption' color='danger' accessibilityLiveRegion='polite'>
					{error}
				</AppText>
			) : null}
		</View>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		container: { gap: spacing.xs + spacing.xxs },
		// Codes are digit sequences: they read left to right in every locale.
		row: { direction: 'ltr' },
		cells: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
		cell: {
			flex: 1,
			maxWidth: layout.controlHeight + spacing.xs,
			minHeight: layout.controlHeight,
			alignItems: 'center',
			justifyContent: 'center',
			borderRadius: radius.md,
			borderWidth: 1,
			borderColor: colors.borderStrong,
			backgroundColor: colors.surfaceElevated,
		},
		cellActive: { borderColor: colors.focus, borderWidth: 2 },
		cellError: { borderColor: colors.danger },
		cellDisabled: { opacity: 0.6 },
		caret: {
			position: 'absolute',
			width: 2,
			height: typography.title.lineHeight,
			borderRadius: 1,
			backgroundColor: colors.focus,
		},
		input: {
			...StyleSheet.absoluteFill,
			color: 'transparent',
			backgroundColor: 'transparent',
			fontSize: typography.body.fontSize,
		},
	})
