import { StyleSheet, Switch, View } from 'react-native'

import { layout, spacing } from '@/theme'

import { AppText } from './AppText'

export interface SwitchRowProps {
	label: string
	/** One line under the label, also read as the switch's hint. */
	description?: string
	value: boolean
	onValueChange: (next: boolean) => void
	disabled?: boolean
	testID?: string
}

export function SwitchRow({
	label,
	description,
	value,
	onValueChange,
	disabled,
	testID,
}: SwitchRowProps) {
	return (
		<View style={styles.row}>
			{/* The switch carries the label and description, so screen readers announce one control. */}
			<View
				style={styles.text}
				accessibilityElementsHidden
				importantForAccessibility='no-hide-descendants'
			>
				<AppText variant='body'>{label}</AppText>
				{description ? (
					<AppText variant='caption' color='textSecondary'>
						{description}
					</AppText>
				) : null}
			</View>
			<Switch
				value={value}
				onValueChange={onValueChange}
				disabled={disabled}
				accessibilityLabel={label}
				accessibilityHint={description}
				testID={testID}
			/>
		</View>
	)
}

const styles = StyleSheet.create({
	row: {
		minHeight: layout.minTouchTarget,
		flexDirection: 'row',
		alignItems: 'center',
		gap: spacing.md,
	},
	text: { flex: 1, gap: spacing.xxs },
})
