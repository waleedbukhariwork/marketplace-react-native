import { StyleSheet, View } from 'react-native'

import { AppText } from '@/components/ui'
import { copy, formatMessage, formatMoney } from '@/i18n'
import { spacing } from '@/theme'

import { arrivalText } from './checkoutLabels'
import type { CheckoutQuote } from '../types'

const t = copy.checkout

/** One block per seller: dates and what delivery costs (charged once, with the first package). */
export function DeliveryPackages({ quote }: { quote: CheckoutQuote }) {
	const { packages, cart } = quote
	const delivery = cart.delivery
	const money = (minor: number) => formatMoney(minor, cart.currency)
	return (
		<View style={styles.root}>
			{packages.map((pkg, index) => {
				const arrival = arrivalText(pkg.earliestDate, pkg.latestDate)
				return (
					<View key={pkg.store.id} style={styles.package}>
						<AppText variant='bodyStrong'>
							{formatMessage(t.packageTitle, {
								index: index + 1,
								count: packages.length,
								store: pkg.store.name,
							})}
						</AppText>
						{arrival ? <AppText variant='callout'>{arrival}</AppText> : null}
						<AppText variant='caption' color='textSecondary'>
							{pkg.deliveryFeeMinor === 0
								? t.deliveryFree
								: formatMessage(t.deliveryFee, { fee: money(pkg.deliveryFeeMinor) })}
						</AppText>
					</View>
				)
			})}
			{packages.length > 1 ? (
				<AppText variant='caption' color='textSecondary'>
					{formatMessage(t.packagesNote, { count: packages.length })}
				</AppText>
			) : null}
			{delivery && delivery.chargedFeeMinor > 0 && delivery.freeOverMinor !== null ? (
				<AppText variant='caption' color='textSecondary'>
					{formatMessage(t.freeOver, { amount: money(delivery.freeOverMinor) })}
				</AppText>
			) : null}
		</View>
	)
}

const styles = StyleSheet.create({
	root: { gap: spacing.md },
	package: { gap: spacing.xxs },
})
