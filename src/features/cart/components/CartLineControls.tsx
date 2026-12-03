import { StyleSheet, View } from 'react-native'

import { Button, QuantityStepper } from '@/components/ui'
import { appConfig } from '@/config/app'
import { copy, formatMessage } from '@/i18n'
import { spacing } from '@/theme'

import type { CartLine } from '../types'

const t = copy.cart

export interface CartLineControlsProps {
	line: CartLine
	title: string
	disabled: boolean
	onChangeQuantity: (quantity: number) => void
}

/** Quantity stepper and Remove for one line; a line no longer sold can only be removed. */
export function CartLineControls({
	line,
	title,
	disabled,
	onChangeQuantity,
}: CartLineControlsProps) {
	return (
		<View style={styles.actions}>
			{line.status === 'unavailable' ? null : (
				<QuantityStepper
					value={line.quantity}
					max={cartLineMax(line)}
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
	)
}

export function cartLineMax(line: CartLine): number {
	return line.maxQuantity ?? appConfig.cart.maxQuantity
}

const styles = StyleSheet.create({
	actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
})
