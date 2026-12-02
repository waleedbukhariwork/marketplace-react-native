import { StyleSheet, View } from 'react-native'

import { Skeleton } from '@/components/ui'
import { layout, spacing } from '@/theme'

/** For `QueryStateView`'s skeleton slot (it adds the progress semantics). Shaped like the product page above the fold: photo, title, price, options, delivery card. */
export function ProductDetailSkeleton() {
	return (
		<View style={styles.container}>
			<Skeleton height='auto' radius='md' style={styles.photo} />
			<Skeleton height={spacing.lg} width='30%' />
			<Skeleton height={spacing.xl} />
			<Skeleton height={spacing.xl} width='70%' />
			<Skeleton height={spacing.xxl} width='45%' />
			<View style={styles.chips}>
				{[0, 1, 2].map((index) => (
					<Skeleton key={index} height={layout.chipHeight} width='28%' radius='pill' />
				))}
			</View>
			<Skeleton height={layout.controlHeight * 2} radius='lg' />
		</View>
	)
}

const styles = StyleSheet.create({
	container: {
		gap: spacing.md,
		paddingHorizontal: layout.screenPaddingHorizontal,
		paddingVertical: spacing.lg,
	},
	photo: { aspectRatio: 1 },
	chips: { flexDirection: 'row', gap: spacing.sm },
})
