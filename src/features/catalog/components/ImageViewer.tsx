import { useState } from 'react'
import {
	FlatList,
	Modal,
	StyleSheet,
	View,
	useWindowDimensions,
	type ListViewToken,
} from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaView } from 'react-native-safe-area-context'

import { AppText, IconButton, RemoteImage } from '@/components/ui'
import { appConfig } from '@/config/app'
import { copy, formatMessage } from '@/i18n'
import { layout, spacing, useThemedStyles, type Theme } from '@/theme'

import { ZoomableView } from './ZoomableView'
import type { ProductImage } from '../types'

const t = copy.catalog.product.photos
const VIEWABILITY = { itemVisiblePercentThreshold: 60 }

export interface ImageViewerProps {
	images: readonly ProductImage[]
	startIndex: number
	onClose: () => void
}

function largestSource(image: ProductImage) {
	return [...image.sources].sort((a, b) => b.width - a.width).slice(0, 1)
}

/** Full-screen photos at the largest rendition, with pinch, pan and double-tap zoom. */
export function ImageViewer({ images, startIndex, onClose }: ImageViewerProps) {
	const styles = useThemedStyles(createStyles)
	const { width } = useWindowDimensions()
	const [index, setIndex] = useState(startIndex)
	// Paging pauses while a photo is zoomed, so a drag pans the photo instead.
	const [zoomed, setZoomed] = useState(false)
	const [onViewableItemsChanged] = useState(
		() =>
			({ viewableItems }: { viewableItems: ListViewToken[] }) => {
				const first = viewableItems[0]
				if (first?.index != null) setIndex(first.index)
			},
	)
	const count = images.length

	return (
		<Modal visible animationType='fade' presentationStyle='fullScreen' onRequestClose={onClose}>
			{/* A modal is a separate native root; gestures inside it need their own root view. */}
			<GestureHandlerRootView style={styles.fill}>
				<SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
					<View style={styles.header}>
						<AppText
							variant='label'
							accessibilityRole='header'
							accessibilityLiveRegion='polite'
							style={styles.title}
						>
							{count > 1
								? formatMessage(t.position, { index: Math.min(index, count - 1) + 1, count })
								: t.viewerTitle}
						</AppText>
						<IconButton
							icon={{ ios: 'xmark', android: 'close', web: 'close' }}
							accessibilityLabel={copy.common.close}
							onPress={onClose}
						/>
					</View>
					<FlatList
						horizontal
						pagingEnabled
						data={images}
						keyExtractor={(_, position) => String(position)}
						initialScrollIndex={Math.min(startIndex, Math.max(count - 1, 0))}
						getItemLayout={(_, position) => ({
							length: width,
							offset: width * position,
							index: position,
						})}
						showsHorizontalScrollIndicator={false}
						scrollEnabled={!zoomed}
						onViewableItemsChanged={onViewableItemsChanged}
						viewabilityConfig={VIEWABILITY}
						renderItem={({ item, index: position }) => (
							<View style={{ width }}>
								<ZoomableView
									maxScale={appConfig.catalog.imageMaxZoom}
									doubleTapScale={appConfig.catalog.imageDoubleTapZoom}
									onZoomChange={setZoomed}
								>
									<RemoteImage
										sources={largestSource(item)}
										alt={formatMessage(t.label, { alt: item.alt, index: position + 1, count })}
										placeholderColor={item.placeholderColor}
										aspectRatio={item.aspectRatio}
									/>
								</ZoomableView>
							</View>
						)}
					/>
					<AppText variant='caption' color='textSecondary' align='center' style={styles.hint}>
						{t.zoomHint}
					</AppText>
				</SafeAreaView>
			</GestureHandlerRootView>
		</Modal>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		fill: { flex: 1 },
		root: { flex: 1, backgroundColor: colors.background },
		header: {
			flexDirection: 'row',
			alignItems: 'center',
			paddingStart: layout.screenPaddingHorizontal,
			paddingEnd: spacing.sm,
			paddingVertical: spacing.sm,
		},
		title: { flex: 1 },
		hint: { paddingVertical: spacing.sm },
	})
