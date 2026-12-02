import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { AppText, Button, Price, QuantityStepper, RemoteImage } from '@/components/ui'
import { appConfig } from '@/config/app'
import { hrefs } from '@/config/routes'
import { copy, formatMessage } from '@/i18n'
import { layout, motion, spacing } from '@/theme'

import { lineStatusText, priceChangeText } from './cartLabels'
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
	const max = line.maxQuantity ?? appConfig.cart.maxQuantity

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
				<View style={styles.actions}>
					{line.status === 'unavailable' ? null : (
						<QuantityStepper
							value={line.quantity}
							max={max}
							onChange={onChangeQuantity}
							disabled={disabled}
							accessibilityLabel={formatMessage(t.quantityValue, { quantity: line.quantity })}
							decreaseLabel={formatMessage(t.decrease, { title })}
							increaseLabel={formatMessage(t.increase, { title })}
						/>
					)}
					<Button
						label={t.removeShort}
						accessibilityLabel={formatMessage(t.remove, { title })}
						variant='ghost'
						fullWidth={false}
						disabled={disabled}
						onPress={() => onChangeQuantity(0)}
					/>
				</View>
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
	thumb: { width: layout.railTileWidth / 2 },
	body: { flex: 1, gap: spacing.xs },
	actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
	pressed: { opacity: motion.pressedOpacity },
})
