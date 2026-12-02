import { StyleSheet, View, type AccessibilityActionEvent } from 'react-native'

import { radius, spacing, useThemedStyles, type Theme } from '@/theme'

import { AppText } from './AppText'
import { IconButton } from './IconButton'

export interface QuantityStepperProps {
	value: number
	min?: number
	max: number
	onChange: (next: number) => void
	/** Announced name of the control, e.g. "Quantity of Galaxy A56". */
	accessibilityLabel: string
	decreaseLabel: string
	increaseLabel: string
	disabled?: boolean
}

/**
 * − value +. Screen readers get one adjustable control (swipe up or down) instead of two
 * separate buttons, and hear the value and its limits.
 */
export function QuantityStepper({
	value,
	min = 1,
	max,
	onChange,
	accessibilityLabel,
	decreaseLabel,
	increaseLabel,
	disabled = false,
}: QuantityStepperProps) {
	const styles = useThemedStyles(createStyles)
	const canDecrease = !disabled && value > min
	const canIncrease = !disabled && value < max

	const onAction = ({ nativeEvent }: AccessibilityActionEvent) => {
		if (nativeEvent.actionName === 'increment' && canIncrease) onChange(value + 1)
		if (nativeEvent.actionName === 'decrement' && canDecrease) onChange(value - 1)
	}

	return (
		<View
			style={styles.row}
			accessible
			accessibilityRole='adjustable'
			accessibilityLabel={accessibilityLabel}
			accessibilityValue={{ min, max, now: value }}
			accessibilityState={{ disabled }}
			accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
			onAccessibilityAction={onAction}
		>
			<IconButton
				icon={{ ios: 'minus', android: 'remove', web: 'remove' }}
				accessibilityLabel={decreaseLabel}
				disabled={!canDecrease}
				onPress={() => onChange(value - 1)}
			/>
			<AppText variant='bodyStrong' align='center' style={styles.value}>
				{String(value)}
			</AppText>
			<IconButton
				icon={{ ios: 'plus', android: 'add', web: 'add' }}
				accessibilityLabel={increaseLabel}
				disabled={!canIncrease}
				onPress={() => onChange(value + 1)}
			/>
		</View>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		row: {
			flexDirection: 'row',
			alignItems: 'center',
			alignSelf: 'flex-start',
			borderRadius: radius.pill,
			borderWidth: StyleSheet.hairlineWidth * 2,
			borderColor: colors.borderStrong,
		},
		value: { minWidth: spacing.xl },
	})
