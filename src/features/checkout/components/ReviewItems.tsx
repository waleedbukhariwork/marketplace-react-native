import { StyleSheet, View } from 'react-native'

import { AppText, Button } from '@/components/ui'
import { lineStatusText } from '@/features/cart/components/cartLabels'
import { CartLineControls } from '@/features/cart/components/CartLineControls'
import { CartTotals } from '@/features/cart/components/CartTotals'
import type { Cart, CartLine } from '@/features/cart/types'
import { copy, formatMessage, formatMoney } from '@/i18n'
import { radius, spacing, useThemedStyles, type Theme } from '@/theme'

import type { CheckoutQuote } from '../types'

const t = copy.checkout

export interface ReviewItemsProps {
	quote: CheckoutQuote
	/** A line the server refused that the quote still shows as fine (fewer units than asked). */
	flaggedVariantId: string | null
	/** A cart change or placement is in flight. */
	busy: boolean
	updating: boolean
	onChangeQuantity: (variantId: string, quantity: number) => void
	onUpdateOrder: () => void
}

/** The lines to be ordered and the server's totals; lines that need the buyer's decision first. */
export function ReviewItems({
	quote,
	flaggedVariantId,
	busy,
	updating,
	onChangeQuantity,
	onUpdateOrder,
}: ReviewItemsProps) {
	const styles = useThemedStyles(createStyles)
	const { cart } = quote
	const needsAttention = cart.lines.filter((line) => line.status !== 'ok')
	const ordered = cart.lines.filter(
		(line) => line.purchasableQuantity > 0 || line.variantId === flaggedVariantId,
	)

	return (
		<View style={styles.root}>
			{needsAttention.length > 0 ? (
				<View style={styles.attention}>
					<View style={styles.attentionText} accessibilityRole='alert'>
						<AppText variant='bodyStrong'>{t.attentionTitle}</AppText>
						{needsAttention.map((line) => (
							<AppText key={line.variantId} variant='callout'>
								{formatMessage(t.lineProblem, {
									title: line.product?.title ?? copy.cart.unavailableTitle,
									message: lineStatusText(line) ?? '',
								})}
							</AppText>
						))}
						<AppText variant='caption' color='textSecondary'>
							{t.attentionDescription}
						</AppText>
					</View>
					<Button
						label={t.updateOrder}
						loading={updating}
						disabled={busy}
						onPress={onUpdateOrder}
					/>
				</View>
			) : null}
			{ordered.map((line) => (
				<ItemRow
					key={line.variantId}
					line={line}
					currency={cart.currency}
					flagged={line.variantId === flaggedVariantId}
					busy={busy}
					onChangeQuantity={(quantity) => onChangeQuantity(line.variantId, quantity)}
				/>
			))}
			<View style={styles.totals}>
				<CartTotals cart={cart} totalLabel={t.total} />
			</View>
			<AppText variant='caption' color='textSecondary'>
				{t.terms}
			</AppText>
		</View>
	)
}

function ItemRow({
	line,
	currency,
	flagged,
	busy,
	onChangeQuantity,
}: {
	line: CartLine
	currency: Cart['currency']
	flagged: boolean
	busy: boolean
	onChangeQuantity: (quantity: number) => void
}) {
	const title = line.product?.title ?? copy.cart.unavailableTitle
	const details = [
		...(line.optionValues.length > 0
			? [line.optionValues.join(copy.catalog.product.options.valueSeparator)]
			: []),
		...(line.store ? [line.store.name] : []),
		formatMessage(t.quantityLine, { quantity: line.purchasableQuantity || line.quantity }),
	]
	return (
		<View style={itemStyles.row}>
			<View style={itemStyles.text}>
				<AppText variant='callout'>{title}</AppText>
				<AppText variant='caption' color='textSecondary'>
					{details.join(t.detailSeparator)}
				</AppText>
				{flagged ? (
					<>
						<AppText variant='caption' color='danger'>
							{t.shortLine}
						</AppText>
						<CartLineControls
							line={line}
							title={title}
							disabled={busy}
							onChangeQuantity={onChangeQuantity}
						/>
					</>
				) : null}
			</View>
			<AppText variant='callout'>{formatMoney(line.lineTotalMinor, currency)}</AppText>
		</View>
	)
}

const itemStyles = StyleSheet.create({
	row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, paddingVertical: spacing.xs },
	text: { flex: 1, minWidth: '60%', gap: spacing.xxs },
})

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		root: { gap: spacing.sm },
		attention: {
			gap: spacing.sm,
			padding: spacing.lg,
			borderRadius: radius.md,
			backgroundColor: colors.warningSubtle,
		},
		attentionText: { gap: spacing.sm },
		totals: { paddingTop: spacing.sm },
	})
