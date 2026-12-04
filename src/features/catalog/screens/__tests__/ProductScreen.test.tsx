import { QueryClientProvider, onlineManager } from '@tanstack/react-query'
import { fireEvent, screen } from '@testing-library/react-native'
import { useLocalSearchParams } from 'expo-router'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { addToCart } from '@/features/cart/services/cartService'
import { getProduct } from '@/features/catalog/services/catalogService'
import type { ProductDetail } from '@/features/catalog/types'
import { copy } from '@/i18n'
import { AppError } from '@/lib/errors'
import { createTestQueryClient } from '@/test-utils/queryClients'
import { renderWithQueryClient } from '@/test-utils/renderWithQueryClient'

import { ProductScreen } from '../ProductScreen'

jest.mock('expo-router', () => ({
	Stack: { Screen: () => null },
	router: { navigate: jest.fn(), push: jest.fn(), replace: jest.fn(), setParams: jest.fn() },
	useFocusEffect: jest.fn(),
	useLocalSearchParams: jest.fn(),
}))
// The gallery's zoom runs on Reanimated worklets, which need the native runtime.
jest.mock('@/features/catalog/components/ProductGallery', () => ({ ProductGallery: () => null }))
jest.mock('expo-linking', () => ({ createURL: (path: string) => `electra://${path}` }))
let mockRoute: 'guest' | 'customer' = 'guest'
jest.mock('@/features/auth/hooks/useAppRoute', () => ({ useAppRoute: () => mockRoute }))
jest.mock('@/features/auth/hooks/useCustomerId', () => ({
	useCustomerId: () => (mockRoute === 'customer' ? 'buyer-1' : null),
}))
jest.mock('@/features/cart/services/cartService', () => ({
	addToCart: jest.fn(),
	getCart: jest.fn(() => new Promise(() => {})),
	setCartQuantity: jest.fn(),
}))
jest.mock('@/features/catalog/services/catalogService', () => ({ getProduct: jest.fn() }))
jest.mock('@/features/catalog/services/deliveryService', () => ({
	getDeliveryEstimate: jest.fn(),
	listCities: jest.fn(),
}))

const t = copy.catalog.product
const metrics = {
	frame: { x: 0, y: 0, width: 390, height: 844 },
	insets: { top: 0, left: 0, right: 0, bottom: 0 },
}

const page = () => (
	<SafeAreaProvider initialMetrics={metrics}>
		<ProductScreen />
	</SafeAreaProvider>
)
const renderScreen = () => renderWithQueryClient(page())

const product: ProductDetail = {
	id: '6b7c8d9e-0f1a-4b2c-9d3e-4f5a6b7c8d9e',
	slug: 'redmi-note-14',
	title: 'Redmi Note 14',
	description: null,
	brand: { slug: 'xiaomi', name: 'Xiaomi' },
	categoryPath: [],
	store: {
		id: '7c8d9e0f-1a2b-4c3d-8e4f-5a6b7c8d9e0f',
		name: 'Tech Hub',
		slug: 'tech-hub',
		city: null,
	},
	images: [],
	optionNames: [],
	variants: [
		{
			id: '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d',
			optionValues: [],
			price: { amountMinor: 5_999_900, compareAtMinor: null, currency: 'PKR' },
			availability: 'in_stock',
			lowStockCount: null,
			maxPerOrder: 5,
			position: 0,
		},
	],
	specGroups: [],
	rating: { average: 0, count: 0 },
	soldCount: 0,
	condition: 'new',
	conditionGrade: null,
	warranty: { type: 'brand_official', months: 12 },
	ptaStatus: 'approved',
	similar: [],
}

beforeEach(() => {
	mockRoute = 'guest'
	jest.mocked(useLocalSearchParams).mockReturnValue({ slug: 'redmi-note-14' })
})

afterEach(() => onlineManager.setOnline(true))

describe('ProductScreen', () => {
	it('shows a placeholder shaped like the page while loading', async () => {
		jest.mocked(getProduct).mockReturnValue(new Promise(() => {}))
		await renderScreen()
		expect(screen.getByRole('progressbar')).toBeBusy()
	})

	it('says it is offline instead of loading forever', async () => {
		onlineManager.setOnline(false)
		await renderScreen()
		expect(screen.getByText(copy.common.offlineTitle)).toBeOnTheScreen()
		expect(getProduct).not.toHaveBeenCalled()
	})

	it('offers a retry when the product does not load', async () => {
		jest
			.mocked(getProduct)
			.mockRejectedValue(
				new AppError('failed', { kind: 'unexpected', userMessage: 'safe message' }),
			)
		await renderScreen()
		expect(await screen.findByText(t.loadFailedTitle)).toBeOnTheScreen()
		expect(screen.getByRole('button', { name: copy.common.tryAgain })).toBeOnTheScreen()
	})

	it('shows the product once it arrives', async () => {
		jest.mocked(getProduct).mockResolvedValue(product)
		await renderScreen()
		expect(await screen.findByRole('header', { name: 'Redmi Note 14' })).toBeOnTheScreen()
		expect(screen.getByRole('button', { name: copy.cart.add })).toBeOnTheScreen()
	})

	it('says the product is unavailable when it is no longer listed', async () => {
		jest.mocked(getProduct).mockResolvedValue(null)
		await renderScreen()
		expect(await screen.findByText(t.unavailableTitle)).toBeOnTheScreen()
	})

	it('drops an add error when the buyer picks another variant', async () => {
		mockRoute = 'customer'
		const [first] = product.variants
		if (!first) throw new Error('fixture needs a variant')
		const second = { ...first, id: '8d9e0f1a-2b3c-4d4e-9f5a-6b7c8d9e0f1a', position: 1 }
		jest.mocked(getProduct).mockResolvedValue({ ...product, variants: [first, second] })
		jest
			.mocked(addToCart)
			.mockRejectedValue(
				new AppError('failed', { kind: 'unexpected', userMessage: 'safe message' }),
			)
		jest.mocked(useLocalSearchParams).mockReturnValue({ slug: product.slug, variant: first.id })
		const queryClient = createTestQueryClient()
		const { rerender } = await renderWithQueryClient(page(), queryClient)

		await fireEvent.press(await screen.findByRole('button', { name: copy.cart.add }))
		expect(await screen.findByText('safe message')).toBeOnTheScreen()

		jest.mocked(useLocalSearchParams).mockReturnValue({ slug: product.slug, variant: second.id })
		await rerender(<QueryClientProvider client={queryClient}>{page()}</QueryClientProvider>)
		expect(screen.queryByText('safe message')).toBeNull()
		expect(screen.getByRole('button', { name: copy.cart.add })).toBeEnabled()
	})
})
