import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import type { ReactNode } from 'react'

import { hrefs } from '@/config/routes'
import { listAddresses } from '@/features/addresses/services/addressService'
import type { Address } from '@/features/addresses/types'
import type { GuestCartMergeState } from '@/features/cart/hooks/guestCartMerge'
import { setCartQuantity } from '@/features/cart/services/cartService'
import type { CartLine } from '@/features/cart/types'
import { getCheckoutQuote, placeOrder } from '@/features/checkout/services/checkoutService'
import type { CheckoutQuote, PlacedCheckout } from '@/features/checkout/types'
import { AppError, type AppErrorKind } from '@/lib/errors'
import { createTestQueryClient } from '@/test-utils/renderWithProviders'

import { forgetUnconfirmedOrder } from '../unconfirmedOrder'
import { useCheckoutFlow } from '../useCheckoutFlow'

jest.mock('expo-router', () => ({ router: { replace: jest.fn() }, useFocusEffect: jest.fn() }))
jest.mock('@/features/auth/hooks/useAppRoute', () => ({ useAppRoute: () => 'customer' }))
jest.mock('@/features/auth/hooks/useCustomerId', () => ({ useCustomerId: () => 'user-a' }))
jest.mock('@/features/catalog/hooks/buyerCity', () => ({ useBuyerCityId: () => null }))
let mockMerge: GuestCartMergeState
jest.mock('@/features/cart/hooks/guestCartMerge', () => ({
	useGuestCartMergeState: () => mockMerge,
}))
jest.mock('@/features/addresses/services/addressService', () => ({ listAddresses: jest.fn() }))
jest.mock('@/features/cart/services/cartService', () => ({
	addToCart: jest.fn(),
	getCart: jest.fn(() => new Promise(() => {})),
	quoteCart: jest.fn(),
	setCartQuantity: jest.fn(),
}))
jest.mock('@/features/checkout/services/checkoutService', () => ({
	getCheckoutQuote: jest.fn(),
	getPlacedCheckout: jest.fn(),
	placeOrder: jest.fn(),
}))

const HOME_ID = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f'
const WORK_ID = '2d3e4f5a-6b7c-4d8e-9f0a-1b2c3d4e5f6a'
const city = { id: '3e4f5a6b-7c8d-4e9f-8a1b-2c3d4e5f6a7b', name: 'Lahore', province: 'Punjab' }

const addressFor = (id: string, isDefault: boolean): Address => ({
	id,
	isDefault,
	label: 'home',
	recipientName: 'Ayesha Khan',
	phoneE164: '+923001234567',
	area: 'Gulberg',
	street: '12 Main Boulevard',
	landmark: null,
	postalCode: null,
	city,
})

const lineFor = (variantId: string, overrides: Partial<CartLine> = {}): CartLine => ({
	variantId,
	quantity: 2,
	purchasableQuantity: 2,
	maxQuantity: 5,
	status: 'ok',
	unitPriceMinor: 100000,
	compareAtMinor: null,
	addedPriceMinor: 100000,
	lineTotalMinor: 200000,
	optionNames: [],
	optionValues: [],
	product: null,
	store: null,
	...overrides,
})

function quoteFor(addressId: string, overrides: Partial<CheckoutQuote> = {}): CheckoutQuote {
	const { isDefault: _isDefault, ...address } = addressFor(addressId, true)
	return {
		address,
		cart: {
			lines: [lineFor('variant-1')],
			itemCount: 2,
			subtotalMinor: 200000,
			currency: 'PKR',
			delivery: null,
			totalMinor: 200000,
		},
		packages: [],
		payment: {
			codAvailable: true,
			openCodCheckouts: 0,
			maxOpenCodCheckouts: 3,
			maxCodTotalMinor: 50_000_000,
		},
		canPlace: true,
		blocker: null,
		...overrides,
	}
}

const failure = (kind: AppErrorKind, code?: string) =>
	new AppError('detail', { kind, userMessage: 'safe message', code })
const placed = { id: '4f5a6b7c-8d9e-4f0a-9b1c-2d3e4f5a6b7c' } as PlacedCheckout

let queryClient: QueryClient

async function setup() {
	queryClient = createTestQueryClient()
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	)
	const hook = await renderHook(() => useCheckoutFlow(), { wrapper })
	return hook.result
}

async function loaded() {
	const flow = await setup()
	await waitFor(() => expect(flow.current.quote.data).toBeTruthy())
	return flow
}

beforeEach(() => {
	mockMerge = { pending: false, failed: false, waitingCount: 0, retry: jest.fn() }
	jest
		.mocked(listAddresses)
		.mockResolvedValue([addressFor(WORK_ID, false), addressFor(HOME_ID, true)])
	jest.mocked(getCheckoutQuote).mockImplementation(async (addressId) => quoteFor(addressId))
})

afterEach(() => {
	forgetUnconfirmedOrder('user-a')
	jest.clearAllMocks()
})

describe('useCheckoutFlow address', () => {
	it('quotes the default address until the buyer picks another', async () => {
		const flow = await loaded()
		expect(flow.current.address?.id).toBe(HOME_ID)

		await act(async () => flow.current.selectAddress(WORK_ID))

		expect(flow.current.address?.id).toBe(WORK_ID)
		await waitFor(() => expect(getCheckoutQuote).toHaveBeenCalledWith(WORK_ID, expect.anything()))
	})

	it('holds the quote back while the guest cart is joining the account', async () => {
		mockMerge = { ...mockMerge, pending: true, waitingCount: 1 }
		const flow = await setup()
		await waitFor(() => expect(flow.current.address?.id).toBe(HOME_ID))
		expect(getCheckoutQuote).not.toHaveBeenCalled()
		expect(flow.current.quote.fetchStatus).toBe('idle')
	})
})

describe('useCheckoutFlow placing', () => {
	it('places the quoted total for the quoted address and opens the confirmation', async () => {
		jest.mocked(placeOrder).mockResolvedValue(placed)
		const flow = await loaded()

		await act(async () => flow.current.placeOrder())

		await waitFor(() => expect(router.replace).toHaveBeenCalledWith(hrefs.orderPlaced(placed.id)))
		expect(placeOrder).toHaveBeenCalledWith({
			idempotencyKey: expect.any(String),
			addressId: HOME_ID,
			expectedTotalMinor: 200000,
		})
		expect(flow.current.failure).toBeNull()
	})

	it('fetches the quote again after a refusal', async () => {
		jest.mocked(placeOrder).mockRejectedValue(failure('validation', 'EL001'))
		const flow = await loaded()
		expect(getCheckoutQuote).toHaveBeenCalledTimes(1)

		await act(async () => flow.current.placeOrder())

		await waitFor(() => expect(flow.current.failure?.kind).toBe('priceChanged'))
		await waitFor(() => expect(getCheckoutQuote).toHaveBeenCalledTimes(2))
		expect(router.replace).not.toHaveBeenCalled()
	})

	it('keeps the page and retries with the same key when the outcome is unknown', async () => {
		jest.mocked(placeOrder).mockRejectedValueOnce(failure('network')).mockResolvedValueOnce(placed)
		const flow = await loaded()

		await act(async () => flow.current.placeOrder())
		await waitFor(() => expect(flow.current.failure?.kind).toBe('unconfirmed'))
		expect(getCheckoutQuote).toHaveBeenCalledTimes(1)

		await act(async () => flow.current.placeOrder())

		await waitFor(() => expect(router.replace).toHaveBeenCalledWith(hrefs.orderPlaced(placed.id)))
		const [first, second] = jest.mocked(placeOrder).mock.calls.map(([request]) => request)
		expect(second?.idempotencyKey).toBe(first?.idempotencyKey)
	})

	it('opens the order an earlier attempt placed when the key is reported as used', async () => {
		jest
			.mocked(placeOrder)
			.mockRejectedValueOnce(failure('network'))
			.mockRejectedValueOnce(failure('validation', 'EL012'))
			.mockResolvedValueOnce(placed)
		const flow = await loaded()
		await act(async () => flow.current.placeOrder())
		await waitFor(() => expect(flow.current.failure?.kind).toBe('unconfirmed'))
		expect(flow.current.openPlacedOrder).toBeUndefined()

		await act(async () => flow.current.placeOrder())
		await waitFor(() => expect(flow.current.failure?.kind).toBe('alreadyPlaced'))
		const firstRequest = jest.mocked(placeOrder).mock.calls[0]?.[0]

		await act(async () => flow.current.openPlacedOrder?.())

		await waitFor(() => expect(router.replace).toHaveBeenCalledWith(hrefs.orderPlaced(placed.id)))
		expect(jest.mocked(placeOrder).mock.calls[2]?.[0]).toEqual(firstRequest)
	})
})

describe('useCheckoutFlow cart changes', () => {
	it('updates the order to what can be bought: reduced lines shrink, the rest are removed', async () => {
		jest.mocked(getCheckoutQuote).mockImplementation(async (addressId) =>
			quoteFor(addressId, {
				canPlace: false,
				blocker: 'lines_need_attention',
				cart: {
					...quoteFor(addressId).cart,
					lines: [
						lineFor('variant-ok'),
						lineFor('variant-reduced', { status: 'quantity_reduced', purchasableQuantity: 1 }),
						lineFor('variant-gone', { status: 'unavailable', purchasableQuantity: 0 }),
					],
				},
			}),
		)
		jest.mocked(setCartQuantity).mockImplementation(async () => quoteFor(HOME_ID).cart)
		const flow = await loaded()

		await act(async () => flow.current.updateOrder())

		await waitFor(() => expect(setCartQuantity).toHaveBeenCalledTimes(2))
		expect(
			jest.mocked(setCartQuantity).mock.calls.map(([variantId, quantity]) => [variantId, quantity]),
		).toEqual([
			['variant-reduced', 1],
			['variant-gone', 0],
		])
		await waitFor(() => expect(flow.current.updating).toBe(false))
		expect(flow.current.failure).toBeNull()
	})

	it('shows why a quantity change was refused', async () => {
		jest.mocked(setCartQuantity).mockRejectedValue(failure('validation', 'EL003'))
		const flow = await loaded()

		await act(async () => flow.current.changeQuantity('variant-1', 4))

		await waitFor(() =>
			expect(flow.current.failure).toEqual({ kind: 'refused', message: 'safe message' }),
		)
	})
})
