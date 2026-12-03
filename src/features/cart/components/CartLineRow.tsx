import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { AppText, Price, RemoteImage } from '@/components/ui'
import { hrefs } from '@/config/routes'
import { copy, formatMessage } from '@/i18n'
import { layout, motion, spacing } from '@/theme'

import { lineStatusText, priceChangeText } from './cartLabels'
import { CartLineControls, cartLineMax } from './CartLineControls'
import type { Cart, CartLine } from '../types'

const t = copy.cart

export interface CartLineRowProps {
	line: CartLine
	currency: Cart['currency']
	onChangeQuantity: (quantity: number) => void
	disabled?: boolean
}

export function CartLineRow({
	line,
	currency,
	onChangeQuantity,
	disabled = false,
}: CartLineRowProps) {
	const { product } = line
	const status = lineStatusText(line)
	const priceChange = priceChangeText(line, currency)
	const title = product?.title ?? t.unavailableTitle
	const max = cartLineMax(line)

	return (
		<View style={styles.row}>
			<Pressable
				accessibilityRole={product ? 'button' : undefined}
				accessibilityLabel={product?.title}
				disabled={!product}
				onPress={product ? () => router.push(hrefs.product(product.slug)) : undefined}
				style={({ pressed }) => [styles.thumb, pressed && styles.pressed]}
			>
				<RemoteImage
					sources={product?.image?.sources ?? null}
					placeholderColor={product?.image?.placeholderColor}
					recyclingKey={line.variantId}
				/>
			</Pressable>
			<View style={styles.body}>
				<AppText variant='callout' numberOfLines={2}>
					{title}
				</AppText>
				{line.optionValues.length > 0 ? (
					<AppText variant='caption' color='textSecondary'>
						{line.optionValues.join(copy.catalog.product.options.valueSeparator)}
					</AppText>
				) : null}
				{line.unitPriceMinor !== null ? (
					<Price amount={line.unitPriceMinor} compareAt={line.compareAtMinor} currency={currency} />
				) : null}
				{priceChange ? (
					<AppText variant='caption' color='warning'>
						{priceChange}
					</AppText>
				) : null}
				{status ? (
					<AppText
						variant='caption'
						color={line.status === 'quantity_reduced' ? 'warning' : 'danger'}
					>
						{status}
					</AppText>
				) : null}
				<CartLineControls
					line={line}
					title={title}
					disabled={disabled}
					onChangeQuantity={onChangeQuantity}
				/>
				{line.status !== 'unavailable' && line.quantity >= max ? (
					<AppText variant='caption' color='textSecondary'>
						{formatMessage(t.maxPerOrder, { count: max })}
					</AppText>
				) : null}
			</View>
		</View>
	)
}

const styles = StyleSheet.create({
	row: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.md },
	thumb: { width: layout.rowThumbSize },
	body: { flex: 1, gap: spacing.xs },
	pressed: { opacity: motion.pressedOpacity },
})
