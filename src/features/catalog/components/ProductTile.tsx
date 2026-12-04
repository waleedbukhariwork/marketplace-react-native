import { router } from 'expo-router'
import { SymbolView } from 'expo-symbols'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { AppText, Badge, Price, RemoteImage } from '@/components/ui'
import { hrefs } from '@/config/routes'
import { layout, motion, spacing, useTheme } from '@/theme'

import { productAccessibilityLabel, productBadges, ratingSummaryText } from './productLabels'
import type { ProductCard } from '../types'

export interface ProductTileProps {
	product: ProductCard
	/** An action over the photo's top end (the wishlist heart); focusable on its own. */
	accessory?: ReactNode
}

export function ProductTile({ product, accessory }: ProductTileProps) {
	const { colors } = useTheme()
	const content = (
		<>
			<RemoteImage
				sources={product.image?.sources ?? null}
				placeholderColor={product.image?.placeholderColor}
				recyclingKey={product.id}
			/>
			<View style={styles.body}>
				<AppText variant='callout' numberOfLines={2}>
					{product.title}
				</AppText>
				{product.rating.count > 0 ? (
					<View style={styles.rating}>
						<SymbolView
							name={{ ios: 'star.fill', android: 'star', web: 'star' }}
							size={layout.iconSize.sm}
							tintColor={colors.warning}
						/>
						<AppText variant='caption' color='textSecondary'>
							{ratingSummaryText(product.rating)}
						</AppText>
					</View>
				) : null}
				<Price
					amount={product.price.amountMinor}
					compareAt={product.price.compareAtMinor}
					currency={product.price.currency}
				/>
				<View style={styles.badges}>
					{productBadges(product).map((badge) => (
						<Badge key={badge.label} label={badge.label} tone={badge.tone} />
					))}
				</View>
			</View>
		</>
	)

	const tile = (
		<Pressable
			style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
			accessibilityRole='button'
			accessibilityLabel={productAccessibilityLabel(product)}
			onPress={() => router.push(hrefs.product(product.slug))}
		>
			{content}
		</Pressable>
	)
	if (!accessory) return tile
	// A sibling, not a child: an accessible tile would hide its children from screen readers.
	return (
		<View>
			{tile}
			<View style={styles.accessory}>{accessory}</View>
		</View>
	)
}

const styles = StyleSheet.create({
	tile: { gap: spacing.sm },
	pressed: { opacity: motion.pressedOpacity },
	body: { gap: spacing.xs },
	rating: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
	badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
	accessory: { position: 'absolute', top: spacing.xs, end: spacing.xs },
})
