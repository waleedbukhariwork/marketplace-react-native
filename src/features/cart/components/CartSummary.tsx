import { StyleSheet, View } from 'react-native'

import { AppText } from '@/components/ui'
import { copy } from '@/i18n'
import { spacing } from '@/theme'

import { CartTotals } from './CartTotals'
import type { Cart } from '../types'

export interface CartSummaryProps {
	cart: Cart
	isUpdating: boolean
	onChooseCity: () => void
}

export function CartSummary({ cart, isUpdating, onChooseCity }: CartSummaryProps) {
	return (
		<View style={styles.summary}>
			<AppText variant='headline' accessibilityRole='header'>
				{copy.cart.summaryTitle}
			</AppText>
			<CartTotals cart={cart} isUpdating={isUpdating} onChooseCity={onChooseCity} />
		</View>
	)
}

const styles = StyleSheet.create({
	summary: { gap: spacing.sm },
})
