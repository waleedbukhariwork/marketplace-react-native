import { StyleSheet, View } from 'react-native'

import { AmountRow, AppText, Chip } from '@/components/ui'
import { copy, formatInteger, formatMessage, formatMoney } from '@/i18n'
import { spacing } from '@/theme'

import type { Cart } from '../types'

const t = copy.cart

export interface CartSummaryProps {
	cart: Cart
	/** A change is still on its way: the server's totals are not in yet. */
	isUpdating: boolean
	onChooseCity: () => void
}

/** Server-computed amounts only; nothing here is added up on the device. */
export function CartSummary({ cart, isUpdating, onChooseCity }: CartSummaryProps) {
	const money = (minor: number) => formatMoney(minor, cart.currency)
	const delivery = cart.delivery
	return (
		<View style={styles.summary} accessibilityLiveRegion='polite'>
			<AppText variant='headline' accessibilityRole='header'>
				{t.summaryTitle}
			</AppText>
			<AmountRow
				label={
					cart.itemCount === 1
						? t.itemsOne
						: formatMessage(t.items, { count: formatInteger(cart.itemCount) })
				}
				value={isUpdating ? t.updating : money(cart.subtotalMinor)}
			/>
			<View style={styles.row}>
				<AppText variant='callout' style={styles.label}>
					{t.delivery}
				</AppText>
				{delivery ? (
					<AppText variant='callout'>
						{isUpdating
							? t.updating
							: delivery.chargedFeeMinor === 0
								? t.deliveryFree
								: money(delivery.chargedFeeMinor)}
					</AppText>
				) : (
					<Chip label={t.deliveryChooseCity} onPress={onChooseCity} />
				)}
			</View>
			{cart.totalMinor !== null ? (
				<AmountRow
					label={t.total}
					value={isUpdating ? t.updating : money(cart.totalMinor)}
					strong
				/>
			) : null}
		</View>
	)
}

const styles = StyleSheet.create({
	summary: { gap: spacing.sm },
	row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
	label: { flex: 1 },
})
