import type { QueryClient } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react-native'

import { placeOrder } from '@/features/checkout/services/checkoutService'
import type { PlacedCheckout } from '@/features/checkout/types'
import { AppError, INVALID_RESPONSE_CODE, type AppErrorKind } from '@/lib/errors'
import { queryKeys } from '@/lib/query/queryKeys'
import { createTestQueryClient } from '@/test-utils/queryClients'
import { queryClientWrapper } from '@/test-utils/queryClientWrapper'

import { forgetUnconfirmedOrder, getUnconfirmedOrder } from '../unconfirmedOrder'
import { useOrderKey, usePlaceOrder, useUnconfirmedOrder } from '../useCheckout'

let mockUserId: string | null = 'user-a'

jest.mock('@/features/auth/hooks/useCustomerId', () => ({ useCustomerId: () => mockUserId }))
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
	return (await renderHook(hook, { wrapper: queryClientWrapper(queryClient) })).result
}

async function attempt(error: AppError) {
	mockPlaceOrder.mockRejectedValueOnce(error)
	const place = await render(() => usePlaceOrder())
	await act(async () => {
		await expect(place.current.place(request)).rejects.toBe(error)
	})
}

/** Starts placing an order, then signs out before the server answers. */
async function signOutWhilePlacing() {
	let answer: { resolve: (checkout: PlacedCheckout) => void; reject: (error: unknown) => void } = {
		resolve: () => {},
		reject: () => {},
	}
	mockPlaceOrder.mockReturnValueOnce(
		new Promise((resolve, reject) => {
			answer = { resolve, reject }
		}),
	)
	const { result, rerender } = await renderHook(() => usePlaceOrder(), {
		wrapper: queryClientWrapper(queryClient),
	})
	let placing: Promise<unknown> = Promise.resolve()
	await act(async () => {
		placing = result.current.place(request).catch(() => {})
	})
	mockUserId = null
	queryClient.clear()
	await rerender({})
	return { answer, placing }
}

beforeEach(() => {
	mockUserId = 'user-a'
	queryClient = createTestQueryClient()
})

afterEach(() => {
	forgetUnconfirmedOrder('user-a')
	jest.clearAllMocks()
})

describe('placing an order whose outcome is unknown', () => {
	it.each([
		['network', undefined],
		['timeout', undefined],
		['unexpected', INVALID_RESPONSE_CODE],
	] as const)(
		'reuses the key of a request lost to a %s (%s) failure on the next checkout visit',
		async (kind, code) => {
			await attempt(failure(kind, code))
			const key = await render(() => useOrderKey())
			expect(key.current).toBe(request.idempotencyKey)
		},
	)

	it('starts a new key after an unexpected failure that is not about the response', async () => {
		await attempt(failure('unexpected'))
		const key = await render(() => useOrderKey())
		expect(key.current).not.toBe(request.idempotencyKey)
	})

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
		await act(async () => void (await place.current.place(request)))

		const unconfirmed = await render(() => useUnconfirmedOrder())
		expect(unconfirmed.current()).toBeNull()
	})
})

describe('placing an order when the buyer signs out before the answer', () => {
	it('keeps the placed order out of the cache and forgets that account’s unconfirmed request', async () => {
		await attempt(failure('network'))
		const { answer, placing } = await signOutWhilePlacing()

		await act(async () => {
			answer.resolve({ id: 'checkout-1' } as PlacedCheckout)
			await placing
		})

		expect(queryClient.getQueryData(queryKeys.checkout.placed('', 'checkout-1'))).toBeUndefined()
		expect(
			queryClient.getQueryData(queryKeys.checkout.placed('user-a', 'checkout-1')),
		).toBeUndefined()
		expect(getUnconfirmedOrder('user-a')).toBeNull()
	})

	it('remembers a request with an unknown outcome for the account that sent it', async () => {
		const { answer, placing } = await signOutWhilePlacing()

		await act(async () => {
			answer.reject(failure('network'))
			await placing
		})

		expect(getUnconfirmedOrder('user-a')).toEqual(request)
	})
})

describe('placing an order', () => {
	it('refreshes the buyer’s order history and counts', async () => {
		const invalidate = jest.spyOn(queryClient, 'invalidateQueries')
		mockPlaceOrder.mockResolvedValueOnce({ id: 'checkout-1' } as PlacedCheckout)
		const place = await render(() => usePlaceOrder())
		await act(async () => void (await place.current.place(request)))

		expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.orders.own('user-a') })
	})
})
