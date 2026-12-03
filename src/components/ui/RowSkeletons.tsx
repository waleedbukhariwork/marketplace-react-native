import { StyleSheet, View } from 'react-native'

import { layout, spacing } from '@/theme'

import { Skeleton } from './Skeleton'

export interface RowSkeletonsProps {
	count: number
}

/** Placeholder rows the height of a list row with a thumbnail (cart lines, addresses). */
export function RowSkeletons({ count }: RowSkeletonsProps) {
	return (
		<View style={styles.rows}>
			{Array.from({ length: count }, (_, index) => (
				<Skeleton key={index} height={layout.rowThumbSize} radius='md' />
			))}
		</View>
	)
}

const styles = StyleSheet.create({ rows: { gap: spacing.md } })
