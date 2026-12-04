import { StyleSheet, View } from 'react-native'

import { AmountRow, AppText, Chip } from '@/components/ui'
import { copy, formatInteger, formatMessage, formatMoney } from '@/i18n'
import { spacing } from '@/theme'

import type { Cart } from '../types'

const t = copy.cart

export interface CartTotalsProps {
	cart: Cart
	/** A change is still on its way: the server's totals are not in yet. */
	isUpdating?: boolean
	totalLabel?: string
	/** Without a city the delivery row offers this; omitted, the row is left out. */
	onChooseCity?: () => void
}

/** Server-computed amounts only; nothing here is added up on the device. */
export function CartTotals({
	cart,
	isUpdating = false,
	totalLabel = t.total,
	onChooseCity,
}: CartTotalsProps) {
	const amount = (minor: number) => (isUpdating ? t.updating : formatMoney(minor, cart.currency))
	const fee = cart.delivery?.chargedFeeMinor ?? null
	return (
		<View style={styles.totals} accessibilityLiveRegion='polite'>
			<AmountRow
				label={
					cart.itemCount === 1
						? t.itemsOne
						: formatMessage(t.items, { count: formatInteger(cart.itemCount) })
				}
				value={amount(cart.subtotalMinor)}
			/>
			{fee !== null ? (
				<AmountRow
					label={t.delivery}
					value={fee === 0 && !isUpdating ? t.deliveryFree : amount(fee)}
				/>
			) : onChooseCity ? (
				<View style={styles.row}>
					<AppText variant='callout' style={styles.label}>
						{t.delivery}
					</AppText>
					<Chip label={t.deliveryChooseCity} onPress={onChooseCity} />
				</View>
			) : null}
			{cart.totalMinor !== null ? (
				<AmountRow label={totalLabel} value={amount(cart.totalMinor)} strong />
			) : null}
		</View>
	)
}

const styles = StyleSheet.create({
	totals: { gap: spacing.sm },
	row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
	label: { flex: 1 },
})
