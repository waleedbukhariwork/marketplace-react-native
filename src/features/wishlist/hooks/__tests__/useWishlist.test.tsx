import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import { listWishlistIds } from '@/features/wishlist/services/wishlistService'
import { createTestQueryClient } from '@/test-utils/renderWithProviders'

import { useWishlistIds } from '../useWishlist'

jest.mock('@/features/auth/hooks/useCustomerId', () => ({ useCustomerId: () => 'user-1' }))
jest.mock('@/features/wishlist/services/wishlistService', () => ({
	listWishlist: jest.fn(),
	listWishlistIds: jest.fn(),
	removeFromWishlist: jest.fn(),
	saveToWishlist: jest.fn(),
}))

describe('useWishlistIds', () => {
	it('keeps the same set across renders until the ids change', async () => {
		jest.mocked(listWishlistIds).mockResolvedValue(['product-1'])
		const queryClient = createTestQueryClient()
		const wrapper = ({ children }: { children: ReactNode }) => (
			<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
		)
		const { result, rerender } = await renderHook(() => useWishlistIds(), { wrapper })
		await waitFor(() => expect(result.current.data?.has('product-1')).toBe(true))
		const first = result.current.data

		await rerender({})

		expect(result.current.data).toBe(first)
	})
})
