import { StyleSheet, View } from 'react-native'

import { spacing } from '@/theme'

import { AppText } from './AppText'

export interface AmountRowProps {
	label: string
	/** Already formatted by `formatMoney` (or a word such as "Free"). */
	value: string
	strong?: boolean
}

/** A label and an amount (summaries, totals); wraps instead of truncating at large text sizes. */
export function AmountRow({ label, value, strong = false }: AmountRowProps) {
	const variant = strong ? 'bodyStrong' : 'callout'
	return (
		<View style={styles.row}>
			<AppText variant={variant} style={styles.label}>
				{label}
			</AppText>
			<AppText variant={variant}>{value}</AppText>
		</View>
	)
}

const styles = StyleSheet.create({
	row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
	label: { flex: 1 },
})
