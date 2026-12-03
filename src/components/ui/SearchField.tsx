import { SymbolView } from 'expo-symbols'
import type { ComponentRef, Ref } from 'react'
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native'

import { copy, formatMessage } from '@/i18n'
import {
	inputTypography,
	layout,
	motion,
	radius,
	spacing,
	useTheme,
	useThemedStyles,
	type Theme,
} from '@/theme'

import { AppText } from './AppText'

export interface SearchFieldProps extends Omit<TextInputProps, 'style' | 'editable'> {
	/** Read by screen readers; the field has no visible label. */
	accessibilityLabel: string
	/** Renders a button that opens the search screen instead of typing in place. */
	onPress?: () => void
	onClear?: () => void
	ref?: Ref<ComponentRef<typeof TextInput>>
}

export function SearchField({
	accessibilityLabel,
	onPress,
	onClear,
	value,
	placeholder,
	ref,
	...inputProps
}: SearchFieldProps) {
	const styles = useThemedStyles(createStyles)
	const { colors } = useTheme()
	const icon = (
		<View accessibilityElementsHidden importantForAccessibility='no-hide-descendants'>
			<SymbolView
				name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
				size={layout.iconSize.sm}
				tintColor={colors.textSecondary}
			/>
		</View>
	)

	if (onPress) {
		return (
			<Pressable
				accessibilityRole='button'
				accessibilityLabel={
					value
						? formatMessage(copy.ui.searchWithText, { label: accessibilityLabel, text: value })
						: accessibilityLabel
				}
				onPress={onPress}
				style={({ pressed }) => [styles.field, pressed && styles.pressed]}
			>
				{icon}
				<AppText
					variant='body'
					color={value ? 'textPrimary' : 'textTertiary'}
					numberOfLines={1}
					style={styles.text}
				>
					{value || placeholder}
				</AppText>
			</Pressable>
		)
	}

	return (
		<View style={styles.field}>
			{icon}
			<TextInput
				ref={ref}
				accessibilityRole='search'
				accessibilityLabel={accessibilityLabel}
				value={value}
				placeholder={placeholder}
				placeholderTextColor={colors.textTertiary}
				selectionColor={colors.primary}
				returnKeyType='search'
				autoCorrect={false}
				enterKeyHint='search'
				maxFontSizeMultiplier={1.6}
				style={styles.input}
				{...inputProps}
			/>
			{onClear && value ? (
				<Pressable
					accessibilityRole='button'
					accessibilityLabel={copy.ui.clearSearch}
					onPress={onClear}
					hitSlop={(layout.minTouchTarget - layout.iconSize.md) / 2}
					style={({ pressed }) => pressed && styles.pressed}
				>
					<SymbolView
						name={{ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }}
						size={layout.iconSize.md}
						tintColor={colors.textTertiary}
					/>
				</Pressable>
			) : null}
		</View>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		field: {
			flex: 1,
			minHeight: layout.minTouchTarget,
			flexDirection: 'row',
			alignItems: 'center',
			gap: spacing.sm,
			paddingHorizontal: spacing.md,
			borderRadius: radius.pill,
			backgroundColor: colors.surface,
		},
		text: { flex: 1 },
		input: {
			flex: 1,
			...inputTypography,
			color: colors.textPrimary,
			paddingVertical: spacing.sm,
		},
		pressed: { opacity: motion.pressedOpacity },
	})
