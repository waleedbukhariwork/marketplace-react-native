import { StyleSheet, View } from 'react-native'

import { RowSkeletons, Skeleton } from '@/components/ui'
import { layout, spacing, typography } from '@/theme'

const AMOUNT_LINES = 3

/** Shaped like an order: number and status, its items, then the amounts. */
export function OrderSkeleton() {
	return (
		<View style={styles.root}>
			<View style={styles.heading}>
				<Skeleton height={typography.title.lineHeight} width='60%' />
				<Skeleton height={typography.label.lineHeight} width='30%' radius='pill' />
			</View>
			<RowSkeletons count={2} />
			<View style={styles.heading}>
				{Array.from({ length: AMOUNT_LINES }, (_, index) => (
					<Skeleton key={index} height={typography.body.lineHeight} />
				))}
			</View>
		</View>
	)
}

const styles = StyleSheet.create({
	root: { gap: spacing.xl, padding: layout.screenPaddingHorizontal },
	heading: { gap: spacing.sm },
})
