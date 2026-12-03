import { fireEvent, screen } from '@testing-library/react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { StyleSheet } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { hrefs } from '@/config/routes'
import { getProduct } from '@/features/catalog/services/catalogService'
import type { ProductDetail } from '@/features/catalog/types'
import { copy } from '@/i18n'
import { renderWithQueryClient } from '@/test-utils/renderWithQueryClient'

import { ProductPhotosScreen } from '../ProductPhotosScreen'

jest.mock('expo-router', () => ({
	router: { back: jest.fn(), canGoBack: jest.fn(), replace: jest.fn() },
	useFocusEffect: jest.fn(),
	useLocalSearchParams: jest.fn(),
}))
// Gestures run on the UI thread, which Jest does not have.
jest.mock('@/features/catalog/components/ZoomableView', () => ({
	ZoomableView: ({ children }: { children: React.ReactNode }) => children,
}))
jest.mock('@/features/catalog/services/catalogService', () => ({ getProduct: jest.fn() }))

const metrics = {
	frame: { x: 0, y: 0, width: 390, height: 844 },
	insets: { top: 47, left: 0, right: 0, bottom: 34 },
}
const photo = (alt: string) => ({
	alt,
	aspectRatio: 0.5,
	placeholderColor: null,
	variantId: null,
	sources: [{ uri: `https://example.com/${alt}.jpg`, width: 800, height: 1600 }],
})
const product = {
	slug: 'pixel-9',
	images: [photo('front'), photo('back')],
} as unknown as ProductDetail

const renderScreen = (params: Record<string, string>) => {
	jest.mocked(useLocalSearchParams).mockReturnValue(params)
	return renderWithQueryClient(
		<SafeAreaProvider initialMetrics={metrics}>
			<ProductPhotosScreen />
		</SafeAreaProvider>,
	)
}

beforeEach(() => {
	jest.mocked(getProduct).mockResolvedValue(product)
	jest.mocked(router.canGoBack).mockReturnValue(true)
})

it('closes back to the product page', async () => {
	await renderScreen({ slug: 'pixel-9', photo: '1' })

	expect(await screen.findByText('2 / 2')).toBeOnTheScreen()
	await fireEvent.press(screen.getByRole('button', { name: copy.common.close }))

	expect(router.back).toHaveBeenCalledTimes(1)
})

it('opens the product page on close when the photos were opened from a link', async () => {
	jest.mocked(router.canGoBack).mockReturnValue(false)
	await renderScreen({ slug: 'pixel-9' })

	expect(await screen.findByText('1 / 2')).toBeOnTheScreen()
	await fireEvent.press(screen.getByRole('button', { name: copy.common.close }))

	expect(router.replace).toHaveBeenCalledWith(hrefs.product('pixel-9'))
})

it('keeps tall photos inside the pager, below the close button', async () => {
	await renderScreen({ slug: 'pixel-9' })

	await screen.findByText('1 / 2')
	expect(StyleSheet.flatten(screen.getByTestId('photo-pager').props.style)).toMatchObject({
		overflow: 'hidden',
	})
})

it('starts at the first photo when the position in the link is not a valid one', async () => {
	await renderScreen({ slug: 'pixel-9', photo: '-3' })

	expect(await screen.findByText('1 / 2')).toBeOnTheScreen()
})

it('offers the close button while the photos are still loading', async () => {
	jest.mocked(getProduct).mockReturnValue(new Promise(() => {}))
	await renderScreen({ slug: 'pixel-9' })

	await fireEvent.press(screen.getByRole('button', { name: copy.common.close }))

	expect(router.back).toHaveBeenCalledTimes(1)
})
