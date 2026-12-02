import { FlatList, StyleSheet, View } from 'react-native'

import { AppText } from '@/components/ui'
import { layout, spacing } from '@/theme'

import { ProductTile } from './ProductTile'
import type { ProductCard } from '../types'

export interface ProductRailProps {
	title: string
	products: readonly ProductCard[]
	onPressProduct: (product: ProductCard) => void
}

/** A short, fixed-size horizontal row (home sections). Never paginated. */
export function ProductRail({ title, products, onPressProduct }: ProductRailProps) {
	if (products.length === 0) return null
	return (
		<View style={styles.section}>
			<AppText variant='headline' accessibilityRole='header' style={styles.title}>
				{title}
			</AppText>
			<FlatList
				horizontal
				data={products}
				keyExtractor={(product) => product.id}
				showsHorizontalScrollIndicator={false}
				contentContainerStyle={styles.row}
				renderItem={({ item }) => (
					<View style={styles.tile}>
						<ProductTile product={item} onPress={() => onPressProduct(item)} />
					</View>
				)}
			/>
		</View>
	)
}

const styles = StyleSheet.create({
	section: { gap: spacing.md },
	title: { paddingHorizontal: layout.screenPaddingHorizontal },
	row: { paddingHorizontal: layout.screenPaddingHorizontal, gap: spacing.md },
	tile: { width: layout.railTileWidth },
})
