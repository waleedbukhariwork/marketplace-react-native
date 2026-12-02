import { useState } from 'react'
import { AccessibilityInfo, StyleSheet, View } from 'react-native'

import { AppText, Chip } from '@/components/ui'
import { copy, formatMessage } from '@/i18n'
import { radius, spacing, useThemedStyles, type Theme } from '@/theme'

import { optionValuesText, stockLine } from './productLabels'
import {
	allOutOfStock,
	chooseOption,
	describeOptions,
	type OptionChoice,
	type ProductOption,
} from '../schemas/variantSelection'
import type { ProductVariant } from '../types'

const t = copy.catalog.product

export interface VariantPickerProps {
	optionNames: readonly string[]
	variants: readonly ProductVariant[]
	selected: ProductVariant | null
	onSelect: (variant: ProductVariant) => void
}

/**
 * One chip row per option, then the selected variant's stock. Values that are out of stock or
 * not sold with the other choices stay visible (dashed, announced as unavailable); tapping one
 * still works and says what changed, so buyers are never left guessing.
 */
export function VariantPicker({ optionNames, variants, selected, onSelect }: VariantPickerProps) {
	const styles = useThemedStyles(createStyles)
	const [notice, setNotice] = useState<string | null>(null)
	const options = describeOptions(optionNames, variants, selected)

	const choose = (option: ProductOption, choice: OptionChoice) => {
		if (choice.selected) return
		const change = chooseOption(variants, selected, option.index, choice.value)
		if (!change) return
		const others = selected
			? selected.optionValues.filter((_, position) => position !== option.index)
			: []
		const message =
			change.adjustedOthers && others.length > 0
				? formatMessage(t.options.changedToMatch, {
						value: choice.value,
						others: optionValuesText(others),
					})
				: change.variant.availability === 'out_of_stock'
					? formatMessage(t.options.outOfStock, { value: choice.value })
					: null
		setNotice(message)
		if (message) AccessibilityInfo.announceForAccessibility(message)
		onSelect(change.variant)
	}

	const stock = selected ? stockLine(selected) : null

	return (
		<View style={styles.container}>
			{options.map((option) => (
				<View key={option.name} style={styles.option}>
					<AppText variant='label' accessibilityRole='header'>
						{option.selectedValue === null
							? option.name
							: formatMessage(t.options.selected, {
									name: option.name,
									value: option.selectedValue,
								})}
					</AppText>
					<View
						style={styles.chips}
						accessibilityRole='radiogroup'
						accessibilityLabel={option.name}
					>
						{option.choices.map((choice) => (
							<Chip
								key={choice.value}
								label={choice.value}
								selection='single'
								selected={choice.selected}
								unavailable={choice.status !== 'available'}
								onPress={() => choose(option, choice)}
							/>
						))}
					</View>
				</View>
			))}
			{notice ? (
				<AppText variant='callout' color='textSecondary'>
					{notice}
				</AppText>
			) : null}
			{stock ? (
				<View style={styles.stock} accessible accessibilityLabel={stock.label}>
					<View style={[styles.dot, styles[stock.tone]]} />
					<AppText variant='label' color={stock.tone}>
						{stock.label}
					</AppText>
				</View>
			) : null}
			{allOutOfStock(variants) ? (
				<AppText variant='callout' color='textSecondary'>
					{t.stock.allOutOfStock}
				</AppText>
			) : null}
		</View>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		container: { gap: spacing.lg },
		option: { gap: spacing.sm },
		chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
		stock: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
		dot: { width: spacing.sm, height: spacing.sm, borderRadius: radius.pill },
		success: { backgroundColor: colors.success },
		warning: { backgroundColor: colors.warning },
		danger: { backgroundColor: colors.danger },
	})
