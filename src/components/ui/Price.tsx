import { StyleSheet, View } from 'react-native'

import { copy, discountPercent, formatMessage, formatMoney, type CurrencyCode } from '@/i18n'
import { spacing } from '@/theme'

import { AppText } from './AppText'

export interface PriceProps {
	/** Minor units (paisa for PKR), exactly as the server returned it. */
	amount: number
	currency: CurrencyCode
	/** Earlier price; shown only when it is a real saving of at least 1%. */
	compareAt?: number | null
	size?: 'regular' | 'large'
	testID?: string
}

/** Displays a server-provided price. Never compute or adjust prices on the client. */
export function Price({ amount, currency, compareAt, size = 'regular', testID }: PriceProps) {
	const price = formatMoney(amount, currency)
	const percent = discountPercent(amount, compareAt)
	const saving =
		percent !== null && compareAt != null
			? { was: formatMoney(compareAt, currency), percent }
			: null
	const accessibilityLabel = saving
		? formatMessage(copy.ui.priceWithCompareAt, {
				price,
				compareAt: saving.was,
				percent: saving.percent,
			})
		: price

	return (
		<View
			style={styles.row}
			accessible
			accessibilityRole='text'
			accessibilityLabel={accessibilityLabel}
			testID={testID}
		>
			<AppText variant={size === 'large' ? 'title' : 'bodyStrong'}>{price}</AppText>
			{saving ? (
				<>
					<AppText variant='caption' color='textSecondary' style={styles.struck}>
						{saving.was}
					</AppText>
					<AppText variant='captionStrong' color='danger'>
						{formatMessage(copy.ui.discount, { percent: saving.percent })}
					</AppText>
				</>
			) : null}
		</View>
	)
}

const styles = StyleSheet.create({
	row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: spacing.sm },
	struck: { textDecorationLine: 'line-through' },
})
