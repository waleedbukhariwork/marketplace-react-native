import { useInfiniteQuery } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react-native'

import { createTestQueryClient } from '@/test-utils/queryClients'
import { queryClientWrapper } from '@/test-utils/queryClientWrapper'

import type { Page, PageCursor, Pages } from '../page'
import { useRefetchOnFocus } from '../useRefetchOnFocus'

// The test decides when the screen regains focus.
let mockFocus: () => void = () => {}
jest.mock('expo-router', () => ({
	useFocusEffect: (effect: () => void) => {
		mockFocus = effect
	},
}))

const key = ['orders', 'user-1', 'list', null]
const cursor = (value: string) => value as PageCursor
const page = (id: string, next: string | null): Page<string> => ({
	items: [id],
	nextCursor: next === null ? null : cursor(next),
})

function useList(fetchPage: (cursor: PageCursor | null) => Promise<Page<string>>) {
	useRefetchOnFocus(key, { enabled: true, paginated: true })
	return useInfiniteQuery({
		queryKey: key,
		queryFn: ({ pageParam }) => fetchPage(pageParam),
		initialPageParam: null as PageCursor | null,
		getNextPageParam: (last) => last.nextCursor,
		// Like `usePaginatedQuery`: only focus may refetch here.
		refetchOnMount: false,
	})
}

describe('useRefetchOnFocus', () => {
	it('restarts a stale paginated list from its first page', async () => {
		const queryClient = createTestQueryClient()
		const loaded: Pages<string> = {
			pages: [page('a', 'p2'), page('b', null)],
			pageParams: [null, cursor('p2')],
		}
		queryClient.setQueryData(key, loaded)
		await queryClient.invalidateQueries({ queryKey: key, refetchType: 'none' })
		const fetchPage = jest.fn((at: PageCursor | null) => Promise.resolve(page(at ?? 'first', null)))

		await renderHook(() => useList(fetchPage), { wrapper: queryClientWrapper(queryClient) })
		await act(async () => mockFocus())

		await waitFor(() => expect(fetchPage).toHaveBeenCalled())
		expect(fetchPage.mock.calls).toEqual([[null]])
	})

	it('leaves fresh data alone', async () => {
		const queryClient = createTestQueryClient()
		queryClient.setDefaultOptions({ queries: { staleTime: Infinity, retry: false } })
		queryClient.setQueryData<Pages<string>>(key, { pages: [page('a', null)], pageParams: [null] })
		const fetchPage = jest.fn((at: PageCursor | null) => Promise.resolve(page(at ?? 'first', null)))

		await renderHook(() => useList(fetchPage), { wrapper: queryClientWrapper(queryClient) })
		await act(async () => mockFocus())

		expect(fetchPage).not.toHaveBeenCalled()
	})
})
