import { StyleSheet, View } from 'react-native'

import { Skeleton } from '@/components/ui'
import { spacing } from '@/theme'

const PLACEHOLDER_TILES = 6

/** Shaped like two columns of `ProductTile`, so the first page replaces it without a jump. */
export function ProductGridSkeleton() {
	return (
		<View style={styles.grid}>
			{Array.from({ length: PLACEHOLDER_TILES }, (_, index) => (
				<View key={index} style={styles.cell}>
					<Skeleton height='auto' style={styles.image} radius='md' />
					<Skeleton height={spacing.lg} />
					<Skeleton height={spacing.lg} width='60%' />
					<Skeleton height={spacing.xl} width='45%' />
				</View>
			))}
		</View>
	)
}

const styles = StyleSheet.create({
	grid: { flexDirection: 'row', flexWrap: 'wrap', padding: spacing.sm },
	cell: { width: '50%', padding: spacing.sm, gap: spacing.sm },
	image: { aspectRatio: 1 },
})
