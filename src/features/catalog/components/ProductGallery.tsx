import { useState } from 'react'
import { FlatList, Pressable, StyleSheet, View } from 'react-native'

import { Badge, RemoteImage } from '@/components/ui'
import { copy, formatMessage } from '@/i18n'
import { layout, radius, spacing, useThemedStyles, type Theme } from '@/theme'

import { ImageViewer } from './ImageViewer'
import { usePhotoPager } from './usePhotoPager'
import type { ProductImage } from '../types'

const t = copy.catalog.product.photos

export interface ProductGalleryProps {
	productId: string
	title: string
	images: readonly ProductImage[]
}

export function ProductGallery({ productId, title, images }: ProductGalleryProps) {
	const styles = useThemedStyles(createStyles)
	const { index, width, listProps } = usePhotoPager()
	const [viewerIndex, setViewerIndex] = useState<number | null>(null)

	const count = images.length
	if (count === 0) {
		return (
			<View style={styles.page}>
				<RemoteImage sources={null} alt={title} />
			</View>
		)
	}
	// A refetch can return fewer photos than the one the buyer was on.
	const current = Math.min(index, count - 1)

	return (
		<View>
			<View>
				<FlatList
					{...listProps}
					data={images}
					scrollEnabled={count > 1}
					renderItem={({ item, index: position }) => (
						<Pressable
							style={[styles.page, { width }]}
							accessibilityRole='imagebutton'
							accessibilityLabel={formatMessage(t.label, {
								alt: item.alt,
								index: position + 1,
								count,
							})}
							accessibilityHint={t.openHint}
							onPress={() => setViewerIndex(position)}
						>
							<RemoteImage
								sources={item.sources}
								placeholderColor={item.placeholderColor}
								recyclingKey={`${productId}:${position}`}
							/>
						</Pressable>
					)}
				/>
				{count > 1 ? (
					// Visual only, as are the dots: each photo announces its own position.
					<View
						style={styles.counter}
						accessibilityElementsHidden
						importantForAccessibility='no-hide-descendants'
					>
						<Badge label={formatMessage(t.position, { index: current + 1, count })} />
					</View>
				) : null}
			</View>
			{count > 1 ? (
				<View
					style={styles.dots}
					accessibilityElementsHidden
					importantForAccessibility='no-hide-descendants'
				>
					{images.map((_, position) => (
						<View key={position} style={[styles.dot, position === current && styles.dotActive]} />
					))}
				</View>
			) : null}
			{viewerIndex !== null ? (
				<ImageViewer
					images={images}
					startIndex={viewerIndex}
					onClose={() => setViewerIndex(null)}
				/>
			) : null}
		</View>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		page: { paddingHorizontal: layout.screenPaddingHorizontal },
		counter: {
			position: 'absolute',
			bottom: spacing.md,
			end: layout.screenPaddingHorizontal + spacing.md,
		},
		dots: {
			flexDirection: 'row',
			flexWrap: 'wrap',
			justifyContent: 'center',
			gap: spacing.xs,
			paddingTop: spacing.md,
		},
		dot: {
			width: spacing.sm,
			height: spacing.sm,
			borderRadius: radius.pill,
			backgroundColor: colors.borderStrong,
		},
		dotActive: { backgroundColor: colors.primary },
	})
