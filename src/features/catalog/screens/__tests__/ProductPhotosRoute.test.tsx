import { Slot, router } from 'expo-router'
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library'
import type * as ReactModule from 'react'
import { Text } from 'react-native'

import type * as ImageViewerModule from '@/features/catalog/components/ImageViewer'
import { getProduct } from '@/features/catalog/services/catalogService'
import type { ProductDetail } from '@/features/catalog/types'
import { copy } from '@/i18n'
import { createTestQueryClient } from '@/test-utils/queryClients'
import { queryClientWrapper } from '@/test-utils/queryClientWrapper'
import { colors } from '@/theme'

jest.mock('@/features/auth/hooks/useAppRoute', () => ({ useAppRoute: () => 'guest' }))
jest.mock('@/features/catalog/services/catalogService', () => ({ getProduct: jest.fn() }))
// Gestures run on the UI thread, which Jest does not have.
jest.mock('@/features/catalog/components/ZoomableView', () => ({
	ZoomableView: ({ children }: { children: React.ReactNode }) => children,
}))
// Only the native structure around the real frame is pinned here; ProductPhotosScreen.test renders
// the pager, which would otherwise make this router test load and lay out a photo list too.
jest.mock('@/features/catalog/components/ImageViewer', () => {
	const { createElement } = jest.requireActual<typeof ReactModule>('react')
	const actual = jest.requireActual<typeof ImageViewerModule>(
		'@/features/catalog/components/ImageViewer',
	)
	return {
		...actual,
		ImageViewer: ({ onClose }: ImageViewerModule.ImageViewerProps) =>
			createElement(actual.PhotoViewerFrame, { title: 'photos', onClose, children: null }),
	}
})

const product = {
	slug: 'pixel-9',
	images: [
		{
			alt: 'front',
			aspectRatio: 1,
			placeholderColor: null,
			variantId: null,
			sources: [{ uri: 'https://example.com/front.jpg', width: 800, height: 800 }],
		},
	],
} as unknown as ProductDetail

const Stub = (label: string) => {
	const StubScreen = () => <Text>{label}</Text>
	return StubScreen
}

/* eslint-disable @typescript-eslint/no-require-imports */
const shopRoutes = {
	'shop/_layout': require('@/app/shop/_layout'),
	'shop/(tabs)/_layout': () => <Slot />,
	'shop/(tabs)/index': Stub('shop home'),
	'shop/(tabs)/p/[slug]': Stub('product screen'),
	'shop/p/[slug]/photos': require('@/app/shop/p/[slug]/photos'),
	'shop/checkout': Stub('checkout screen'),
	'shop/order-placed/[id]': Stub('order placed screen'),
	'shop/addresses/new': Stub('new address screen'),
	'shop/addresses/[id]': Stub('edit address screen'),
}
/* eslint-enable @typescript-eslint/no-require-imports */

async function openPhotos() {
	await renderRouter(shopRoutes, {
		initialUrl: '/shop/p/pixel-9',
		wrapper: queryClientWrapper(createTestQueryClient()),
	})
	await act(async () => router.push('/shop/p/pixel-9/photos'))
}

type HostElement = ReturnType<typeof screen.getByRole>

// The native views between the close button and the modal that presents it, nearest first.
function nativeAncestors(element: HostElement) {
	const path: HostElement[] = []
	for (let current = element.parent; current; current = current.parent) {
		path.push(current)
		if (current.type === 'RNSModalScreen') break
	}
	return path
}

beforeEach(() => jest.mocked(getProduct).mockResolvedValue(product))

// Jest has no real insets; this pins the structure that lets UIKit and Android place the button.
it('puts the close button in the native header of the full-screen modal', async () => {
	await openPhotos()

	const path = nativeAncestors(await screen.findByRole('button', { name: copy.common.close }))
	const header = path.find((view) => view.type === 'RNSScreenStackHeaderConfig')

	expect(header?.props.hidden).toBe(false)
	expect(path.at(-1)?.type).toBe('RNSModalScreen')
	expect(path.map((view) => view.type)).not.toContain('RNCSafeAreaView')
})

it('closes from the header while the photos are still loading', async () => {
	jest.mocked(getProduct).mockReturnValue(new Promise(() => {}))
	await openPhotos()

	const close = screen.getByRole('button', { name: copy.common.close })
	expect(nativeAncestors(close).map((view) => view.type)).toContain('RNSScreenStackHeaderConfig')
	await fireEvent.press(close)

	expect(screen).toHavePathname('/shop/p/pixel-9')
	expect(screen.getByText('product screen')).toBeOnTheScreen()
})

it('draws the header black with light items in the light scheme', async () => {
	await openPhotos()

	const path = nativeAncestors(await screen.findByRole('button', { name: copy.common.close }))
	const header = path.find((view) => view.type === 'RNSScreenStackHeaderConfig')

	expect(header?.props).toMatchObject({
		backgroundColor: colors.light.media,
		color: colors.light.onMedia,
		titleColor: colors.light.onMedia,
	})
})
