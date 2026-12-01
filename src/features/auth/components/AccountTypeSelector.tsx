import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import { Pressable, StyleSheet, View } from 'react-native'

import { AppText } from '@/components/ui'
import { copy } from '@/i18n'
import { layout, radius, spacing, useThemedStyles, type Theme } from '@/theme'

import type { AccountType } from '../schemas/authSchemas'

const t = copy.auth.accountType

const OPTIONS: {
	value: AccountType
	title: string
	description: string
	icon: SymbolViewProps['name']
}[] = [
	{
		value: 'customer',
		title: t.customerTitle,
		description: t.customerDescription,
		icon: { ios: 'bag', android: 'shopping_bag', web: 'shopping_bag' },
	},
	{
		value: 'vendor',
		title: t.vendorTitle,
		description: t.vendorDescription,
		icon: { ios: 'storefront', android: 'storefront', web: 'storefront' },
	},
]

export interface AccountTypeSelectorProps {
	value: AccountType
	onChange: (value: AccountType) => void
	disabled?: boolean
}

export function AccountTypeSelector({ value, onChange, disabled }: AccountTypeSelectorProps) {
	const styles = useThemedStyles(createStyles)
	return (
		<View style={styles.container}>
			<AppText variant='label' importantForAccessibility='no'>
				{t.label}
			</AppText>
			<View style={styles.row} accessibilityRole='radiogroup' accessibilityLabel={t.label}>
				{OPTIONS.map((option) => {
					const selected = option.value === value
					return (
						<Pressable
							key={option.value}
							accessibilityRole='radio'
							accessibilityLabel={`${option.title}: ${option.description}`}
							accessibilityState={{ checked: selected, disabled }}
							disabled={disabled}
							onPress={() => onChange(option.value)}
							style={[styles.option, selected && styles.optionSelected]}
							testID={`account-type-${option.value}`}
						>
							<SymbolView
								name={option.icon}
								size={layout.iconSize.md}
								tintColor={selected ? styles.iconSelected.color : styles.icon.color}
							/>
							<AppText variant='bodyStrong'>{option.title}</AppText>
							<AppText variant='caption' color='textSecondary'>
								{option.description}
							</AppText>
						</Pressable>
					)
				})}
			</View>
		</View>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		container: { gap: spacing.xs + spacing.xxs },
		row: { flexDirection: 'row', gap: spacing.md },
		option: {
			flex: 1,
			minHeight: layout.minTouchTarget,
			padding: spacing.lg,
			gap: spacing.xs,
			borderRadius: radius.md,
			borderWidth: 1,
			borderColor: colors.borderStrong,
			backgroundColor: colors.surfaceElevated,
		},
		optionSelected: {
			borderColor: colors.primary,
			borderWidth: 2,
			backgroundColor: colors.primarySubtle,
		},
		icon: { color: colors.textSecondary },
		iconSelected: { color: colors.primary },
	})
