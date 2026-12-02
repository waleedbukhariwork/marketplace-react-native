import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import { placeOrder } from '@/features/checkout/services/checkoutService'
import type { PlacedCheckout } from '@/features/checkout/types'
import { AppError, type AppErrorKind } from '@/lib/errors'
import { createTestQueryClient } from '@/test-utils/renderWithProviders'

import { forgetUnconfirmedOrder } from '../unconfirmedOrder'
import { useOrderKey, usePlaceOrder, useUnconfirmedOrder } from '../useCheckout'

jest.mock('@/features/auth/hooks/useCustomerId', () => ({ useCustomerId: () => 'user-a' }))
jest.mock('@/features/checkout/services/checkoutService', () => ({
	getCheckoutQuote: jest.fn(),
	getPlacedCheckout: jest.fn(),
	placeOrder: jest.fn(),
}))

const mockPlaceOrder = jest.mocked(placeOrder)

const request = {
	idempotencyKey: '0b6f9c1e-2a3d-4e5f-8a7b-9c0d1e2f3a4b',
	addressId: '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f',
	expectedTotalMinor: 12_499_900,
}
const failure = (kind: AppErrorKind, code?: string) =>
	new AppError('detail', { kind, userMessage: 'safe message', code })

let queryClient: QueryClient

async function render<T>(hook: () => T) {
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	)
	return (await renderHook(hook, { wrapper })).result
}

async function attempt(error: AppError) {
	mockPlaceOrder.mockRejectedValueOnce(error)
	const place = await render(() => usePlaceOrder())
	await act(async () => {
		await expect(place.current.mutateAsync(request)).rejects.toBe(error)
	})
}

beforeEach(() => {
	queryClient = createTestQueryClient()
})

afterEach(() => {
	queryClient.clear()
	forgetUnconfirmedOrder('user-a')
	jest.clearAllMocks()
})

describe('placing an order whose outcome is unknown', () => {
	it.each(['network', 'timeout', 'unexpected'] as const)(
		'reuses the key of a request lost to a %s failure on the next checkout visit',
		async (kind) => {
			await attempt(failure(kind))
			const key = await render(() => useOrderKey())
			expect(key.current).toBe(request.idempotencyKey)
		},
	)

	it('starts a new key once the server refused the request (nothing was written)', async () => {
		await attempt(failure('network'))
		await attempt(failure('validation', 'EL001'))
		const key = await render(() => useOrderKey())
		expect(key.current).not.toBe(request.idempotencyKey)
	})

	it('keeps the request when the key is reported as used, so the placed order can be fetched', async () => {
		await attempt(failure('network'))
		await attempt(failure('validation', 'EL012'))
		const unconfirmed = await render(() => useUnconfirmedOrder())
		expect(unconfirmed.current()).toEqual(request)
	})

	it('forgets the request once the order is confirmed', async () => {
		await attempt(failure('timeout'))
		mockPlaceOrder.mockResolvedValueOnce({ id: 'checkout-1' } as PlacedCheckout)
		const place = await render(() => usePlaceOrder())
		await act(async () => void (await place.current.mutateAsync(request)))

		const unconfirmed = await render(() => useUnconfirmedOrder())
		expect(unconfirmed.current()).toBeNull()
	})
})
