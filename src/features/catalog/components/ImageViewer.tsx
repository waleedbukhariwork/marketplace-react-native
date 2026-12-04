import { Stack } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { FlatList, StyleSheet, View } from 'react-native'

import { AppText, BottomInset, CloseButton, RemoteImage } from '@/components/ui'
import { appConfig } from '@/config/app'
import { copy, formatMessage } from '@/i18n'
import { spacing, useThemedStyles, type Theme } from '@/theme'

import { usePhotoPager } from './usePhotoPager'
import { ZoomableView } from './ZoomableView'
import type { ProductImage } from '../types'

const t = copy.catalog.product.photos

export interface PhotoViewerFrameProps {
	title: string
	onClose: () => void
	children: ReactNode
}

/**
 * The viewer's page. Title and close sit in the native header, which UIKit and Android place below
 * the status bar on every open; every state (photos, loading, error) renders this frame.
 */
export function PhotoViewerFrame({ title, onClose, children }: PhotoViewerFrameProps) {
	const styles = useThemedStyles(createStyles)
	return (
		<View style={styles.root}>
			<Stack.Screen options={{ title, headerLeft: () => <CloseButton onPress={onClose} /> }} />
			{children}
		</View>
	)
}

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
	const { index, width, listProps } = usePhotoPager(startIndex)
	// Paging pauses while a photo is zoomed, so a drag pans the photo instead.
	const [zoomed, setZoomed] = useState(false)
	const count = images.length

	return (
		<PhotoViewerFrame
			title={
				count > 1
					? formatMessage(t.position, { index: Math.min(index, count - 1) + 1, count })
					: t.viewerTitle
			}
			onClose={onClose}
		>
			{/* Clipped so a photo taller than the page cannot take touches meant for the close button. */}
			<View style={styles.pager} testID='photo-pager'>
				<FlatList
					{...listProps}
					data={images}
					initialScrollIndex={Math.min(startIndex, Math.max(count - 1, 0))}
					scrollEnabled={!zoomed}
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
			</View>
			<BottomInset>
				<AppText variant='caption' color='textSecondary' align='center' style={styles.hint}>
					{t.zoomHint}
				</AppText>
			</BottomInset>
		</PhotoViewerFrame>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		root: { flex: 1, backgroundColor: colors.background },
		pager: { flex: 1, overflow: 'hidden' },
		hint: { paddingVertical: spacing.sm },
	})
