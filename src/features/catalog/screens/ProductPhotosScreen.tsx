import { router, useLocalSearchParams } from 'expo-router'
import { useRef } from 'react'
import { StyleSheet } from 'react-native'

import { QueryStateView } from '@/components/shared/QueryStateView'
import { EmptyState, Skeleton } from '@/components/ui'
import { hrefs } from '@/config/routes'
import { copy } from '@/i18n'
import { layout } from '@/theme'

import { ImageViewer, PhotoViewerFrame } from '../components/ImageViewer'
import { useProduct } from '../hooks/useCatalog'
import { parsePhotoIndexParam, parseSlugParam } from '../schemas/catalogSchemas'
import { galleryImages, parseVariantParam } from '../schemas/variantSelection'

const t = copy.catalog.product

/**
 * A route of its own (a native full-screen modal), not a `Modal` inside the product page, so
 * no touch handler of the page sits between the buyer and the close button.
 */
export function ProductPhotosScreen() {
	const params = useLocalSearchParams()
	const slug = parseSlugParam(params.slug)
	const variantId = parseVariantParam(params.variant)
	const startIndex = parsePhotoIndexParam(params.photo)
	const product = useProduct(slug)
	const closing = useRef(false)

	// Once only: a ✕ tapped while a pulled-down photo is released would otherwise pop the page too.
	const close = () => {
		if (closing.current) return
		closing.current = true
		if (router.canGoBack()) router.back()
		else if (slug) router.replace(hrefs.product(slug))
	}

	const unavailable = (
		<PhotoViewerFrame title={t.photos.viewerTitle} onClose={close}>
			<EmptyState
				icon={{ ios: 'photo', android: 'image', web: 'image' }}
				title={t.unavailableTitle}
				description={t.unavailableDescription}
			/>
		</PhotoViewerFrame>
	)
	if (slug === null) return unavailable

	return (
		<QueryStateView
			query={product}
			errorTitle={t.loadFailedTitle}
			skeleton={<Skeleton height='auto' radius='md' style={styles.photo} />}
			frame={(placeholder) => (
				<PhotoViewerFrame title={t.photos.viewerTitle} onClose={close}>
					{placeholder}
				</PhotoViewerFrame>
			)}
		>
			{(detail) =>
				detail === null || detail.images.length === 0 ? (
					unavailable
				) : (
					<ImageViewer
						images={galleryImages(detail.images, variantId)}
						startIndex={Math.min(startIndex, detail.images.length - 1)}
						onClose={close}
					/>
				)
			}
		</QueryStateView>
	)
}

const styles = StyleSheet.create({
	photo: { aspectRatio: 1, marginHorizontal: layout.screenPaddingHorizontal },
})
