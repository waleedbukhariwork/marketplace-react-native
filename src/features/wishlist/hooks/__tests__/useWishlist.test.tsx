import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import {
	listWishlistIds,
	removeFromWishlist,
	saveToWishlist,
} from '@/features/wishlist/services/wishlistService'
import { AppError } from '@/lib/errors'
import { queryKeys } from '@/lib/query/queryKeys'
import { createTestQueryClient } from '@/test-utils/renderWithProviders'

import { useToggleWishlist, useWishlistIds } from '../useWishlist'

let mockUserId: string | null = 'user-1'
jest.mock('@/features/auth/hooks/useCustomerId', () => ({
	...jest.requireActual('@/features/auth/hooks/useCustomerId'),
	useCustomerId: () => mockUserId,
}))
jest.mock('@/features/wishlist/services/wishlistService', () => ({
	listWishlist: jest.fn(),
	listWishlistIds: jest.fn(() => new Promise(() => {})),
	removeFromWishlist: jest.fn(),
	saveToWishlist: jest.fn(),
}))

const mockSave = jest.mocked(saveToWishlist)
const mockRemove = jest.mocked(removeFromWishlist)
const idsKey = queryKeys.wishlist.ids('user-1')
const refused = () => new AppError('refused', { kind: 'validation', userMessage: 'refused' })

let queryClient: QueryClient

function wrapper({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}

async function setup(saved: string[]) {
	queryClient = createTestQueryClient()
	queryClient.setQueryData(idsKey, saved)
	return renderHook(() => useToggleWishlist(), { wrapper })
}

const savedIds = () => queryClient.getQueryData<string[]>(idsKey)

/** A request the test settles by hand. */
function deferred() {
	let resolve: () => void = () => {}
	let reject: (error: unknown) => void = () => {}
	const promise = new Promise<void>((res, rej) => {
		resolve = res
		reject = rej
	})
	return { promise, resolve, reject }
}

afterEach(() => {
	mockUserId = 'user-1'
	jest.clearAllMocks()
})

describe('useToggleWishlist', () => {
	it('shows a save at once, before the server answers', async () => {
		mockSave.mockImplementation(() => new Promise(() => {}))
		const { result } = await setup([])

		await act(
			async () => void result.current.toggle({ productId: 'a', save: true }).catch(() => {}),
		)

		expect(savedIds()).toEqual(['a'])
	})

	it('undoes only the refused change, keeping a later one on another product', async () => {
		const first = deferred()
		mockSave.mockImplementationOnce(() => first.promise).mockResolvedValueOnce(undefined)
		const { result } = await setup([])

		let failed: Promise<void> = Promise.resolve()
		let succeeded: Promise<void> = Promise.resolve()
		await act(async () => {
			failed = result.current.toggle({ productId: 'a', save: true })
			succeeded = result.current.toggle({ productId: 'b', save: true })
		})
		expect(savedIds()).toEqual(['a', 'b'])

		await act(async () => {
			first.reject(refused())
			await expect(failed).rejects.toBeInstanceOf(AppError)
			await succeeded
		})

		expect(savedIds()).toEqual(['b'])
	})

	it('ends in the last state chosen when an earlier tap on the same heart fails', async () => {
		const save = deferred()
		mockSave.mockImplementationOnce(() => save.promise)
		mockRemove.mockResolvedValueOnce(undefined)
		const { result } = await setup([])

		let saving: Promise<void> = Promise.resolve()
		let removing: Promise<void> = Promise.resolve()
		await act(async () => {
			saving = result.current.toggle({ productId: 'a', save: true })
			removing = result.current.toggle({ productId: 'a', save: false })
		})
		await act(async () => {
			save.reject(refused())
			await expect(saving).rejects.toBeInstanceOf(AppError)
			await removing
		})

		expect(savedIds()).toEqual([])
	})

	it('never writes an answer into the cache after the buyer signed out', async () => {
		const save = deferred()
		mockSave.mockImplementationOnce(() => save.promise)
		const { result, rerender } = await setup([])
		let saving: Promise<void> = Promise.resolve()
		await act(async () => {
			saving = result.current.toggle({ productId: 'a', save: true })
		})

		mockUserId = null
		queryClient.clear()
		await rerender({})
		await act(async () => {
			save.resolve()
			await saving
		})

		expect(savedIds()).toBeUndefined()
	})

	it('refuses a change without a signed-in customer', async () => {
		mockUserId = null
		const { result } = await setup([])

		await expect(result.current.toggle({ productId: 'a', save: true })).rejects.toMatchObject({
			kind: 'authentication',
		})
		expect(mockSave).not.toHaveBeenCalled()
	})
})

describe('useWishlistIds', () => {
	it('keeps the same set across renders until the ids change', async () => {
		jest.mocked(listWishlistIds).mockResolvedValue(['product-1'])
		queryClient = createTestQueryClient()
		const { result, rerender } = await renderHook(() => useWishlistIds(), { wrapper })
		await waitFor(() => expect(result.current.data?.has('product-1')).toBe(true))
		const first = result.current.data

		await rerender({})

		expect(result.current.data).toBe(first)
	})
})
