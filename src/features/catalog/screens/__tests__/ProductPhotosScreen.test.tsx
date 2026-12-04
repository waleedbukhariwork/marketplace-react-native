import { fireEvent, screen } from '@testing-library/react-native'
import { router, useLocalSearchParams, type NativeStackNavigationOptions } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import type * as ReactNativeModule from 'react-native'
import { StyleSheet } from 'react-native'

import { hrefs } from '@/config/routes'
import { getProduct } from '@/features/catalog/services/catalogService'
import type { ProductDetail } from '@/features/catalog/types'
import { copy } from '@/i18n'
import { AppError } from '@/lib/errors'
import { renderWithQueryClient } from '@/test-utils/renderWithQueryClient'
import { colors } from '@/theme'

import { ProductPhotosScreen } from '../ProductPhotosScreen'

// Draws the header options the screen sets, so a test can read the title and press the close item.
jest.mock('expo-router', () => {
	const { Text } = jest.requireActual<typeof ReactNativeModule>('react-native')
	return {
		router: { back: jest.fn(), canGoBack: jest.fn(), replace: jest.fn() },
		Stack: {
			Screen: ({ options }: { options: NativeStackNavigationOptions }) => (
				<>
					<Text accessibilityRole='header'>{options.title}</Text>
					{options.headerLeft?.({ canGoBack: false })}
				</>
			),
		},
		useFocusEffect: jest.fn(),
		useLocalSearchParams: jest.fn(),
	}
})
jest.mock('expo-status-bar', () => ({ StatusBar: jest.fn(() => null) }))
// Gestures run on the UI thread, which Jest does not have.
jest.mock('@/features/catalog/components/ZoomableView', () => ({
	ZoomableView: ({ children }: { children: React.ReactNode }) => children,
}))
jest.mock('@/features/catalog/services/catalogService', () => ({ getProduct: jest.fn() }))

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
	return renderWithQueryClient(<ProductPhotosScreen />)
}

beforeEach(() => {
	jest.mocked(getProduct).mockResolvedValue(product)
	jest.mocked(router.canGoBack).mockReturnValue(true)
})

it('closes back to the product page', async () => {
	await renderScreen({ slug: 'pixel-9', photo: '1' })

	expect(await screen.findByRole('header', { name: '2 / 2' })).toBeOnTheScreen()
	await fireEvent.press(screen.getByRole('button', { name: copy.common.close }))

	expect(router.back).toHaveBeenCalledTimes(1)
})

it('opens the product page on close when the photos were opened from a link', async () => {
	jest.mocked(router.canGoBack).mockReturnValue(false)
	await renderScreen({ slug: 'pixel-9' })

	expect(await screen.findByRole('header', { name: '1 / 2' })).toBeOnTheScreen()
	await fireEvent.press(screen.getByRole('button', { name: copy.common.close }))

	expect(router.replace).toHaveBeenCalledWith(hrefs.product('pixel-9'))
})

it('keeps tall photos inside the pager, below the close button', async () => {
	await renderScreen({ slug: 'pixel-9' })

	await screen.findByRole('header', { name: '1 / 2' })
	expect(StyleSheet.flatten(screen.getByTestId('photo-pager').props.style)).toMatchObject({
		overflow: 'hidden',
	})
})

it('starts at the first photo when the position in the link is not a valid one', async () => {
	await renderScreen({ slug: 'pixel-9', photo: '-3' })

	expect(await screen.findByRole('header', { name: '1 / 2' })).toBeOnTheScreen()
})

it('offers the close button while the photos are still loading', async () => {
	jest.mocked(getProduct).mockReturnValue(new Promise(() => {}))
	await renderScreen({ slug: 'pixel-9' })

	await fireEvent.press(screen.getByRole('button', { name: copy.common.close }))

	expect(router.back).toHaveBeenCalledTimes(1)
})

it('opens the last photo when the position in the link is past it', async () => {
	await renderScreen({ slug: 'pixel-9', photo: '9' })

	expect(await screen.findByRole('header', { name: '2 / 2' })).toBeOnTheScreen()
})

it('keeps the close button when the photos fail to load', async () => {
	jest
		.mocked(getProduct)
		.mockRejectedValue(new AppError('failed', { kind: 'unexpected', userMessage: 'safe message' }))
	await renderScreen({ slug: 'pixel-9' })

	expect(await screen.findByText(copy.catalog.product.loadFailedTitle)).toBeOnTheScreen()
	await fireEvent.press(screen.getByRole('button', { name: copy.common.close }))

	expect(router.back).toHaveBeenCalledTimes(1)
})

it('keeps the close button when the product is no longer listed', async () => {
	jest.mocked(getProduct).mockResolvedValue(null)
	await renderScreen({ slug: 'pixel-9' })

	expect(await screen.findByText(copy.catalog.product.unavailableTitle)).toBeOnTheScreen()
	await fireEvent.press(screen.getByRole('button', { name: copy.common.close }))

	expect(router.back).toHaveBeenCalledTimes(1)
})

it('closes with the screen reader escape gesture', async () => {
	await renderScreen({ slug: 'pixel-9' })

	await screen.findByRole('header', { name: '1 / 2' })
	await fireEvent(screen.getByTestId('photo-viewer'), 'accessibilityEscape')

	expect(router.back).toHaveBeenCalledTimes(1)
})

it('closes once when a second close arrives while the first is under way', async () => {
	await renderScreen({ slug: 'pixel-9' })

	await screen.findByRole('header', { name: '1 / 2' })
	await fireEvent.press(screen.getByRole('button', { name: copy.common.close }))
	await fireEvent(screen.getByTestId('photo-viewer'), 'accessibilityEscape')

	expect(router.back).toHaveBeenCalledTimes(1)
})

it('is black with light text and status bar while the system is in light mode', async () => {
	await renderScreen({ slug: 'pixel-9' })

	await screen.findByRole('header', { name: '1 / 2' })
	expect(StyleSheet.flatten(screen.getByTestId('photo-viewer').props.style)).toMatchObject({
		backgroundColor: colors.light.media,
	})
	expect(screen.getByText(copy.catalog.product.photos.zoomHint)).toHaveStyle({
		color: colors.dark.textSecondary,
	})
	expect(jest.mocked(StatusBar).mock.calls.at(-1)?.[0]).toEqual({ style: 'light' })
})

it('keeps the unavailable notice legible on black', async () => {
	jest.mocked(getProduct).mockResolvedValue(null)
	await renderScreen({ slug: 'pixel-9' })

	expect(await screen.findByText(copy.catalog.product.unavailableTitle)).toHaveStyle({
		color: colors.dark.textPrimary,
	})
})
