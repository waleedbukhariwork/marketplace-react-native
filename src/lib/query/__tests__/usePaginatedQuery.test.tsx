import { focusManager, type QueryClient } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react-native'

import { queryClientWrapper } from '@/test-utils/queryClientWrapper'

import { pageCursorSchema, type Page, type PageRequest } from '../page'
import { createQueryClient } from '../queryClient'
import { usePaginatedQuery } from '../usePaginatedQuery'

const getItemKey = (item: string) => item

function pageFor({ cursor }: PageRequest): Promise<Page<string>> {
	const index = cursor === null ? 0 : Number(cursor)
	return Promise.resolve({
		items: [`item-${index}`],
		nextCursor: pageCursorSchema.parse(String(index + 1)),
	})
}

let queryClient: QueryClient

afterEach(async () => {
	await act(async () => focusManager.setFocused(undefined))
})

async function setup() {
	queryClient = createQueryClient()
	const fetchPage = jest.fn(pageFor)
	const hook = await renderList(fetchPage)
	await waitFor(() => expect(hook.result.current.status).toBe('ready'))
	await act(async () => hook.result.current.loadMore())
	await waitFor(() => expect(hook.result.current.items).toHaveLength(2))
	fetchPage.mockClear()
	return { hook, fetchPage }
}

function renderList(fetchPage: (request: PageRequest) => Promise<Page<string>>) {
	return renderHook(
		() => usePaginatedQuery({ queryKey: ['list'], fetchPage, getItemKey, staleTime: 0 }),
		{ wrapper: queryClientWrapper(queryClient) },
	)
}

describe('usePaginatedQuery', () => {
	it('opening a stale list again refetches only its first page', async () => {
		const { hook, fetchPage } = await setup()
		await hook.unmount()

		const reopened = await renderList(fetchPage)

		await waitFor(() => expect(reopened.result.current.items).toEqual(['item-0']))
		expect(fetchPage).toHaveBeenCalledTimes(1)
		expect(fetchPage.mock.calls[0]?.[0].cursor).toBeNull()
	})

	it('returning to the app refetches only the first page of a stale list', async () => {
		const { hook, fetchPage } = await setup()

		await act(async () => {
			focusManager.setFocused(false)
			focusManager.setFocused(true)
		})

		await waitFor(() => expect(hook.result.current.items).toEqual(['item-0']))
		expect(fetchPage).toHaveBeenCalledTimes(1)
		expect(fetchPage.mock.calls[0]?.[0].cursor).toBeNull()
	})

	it('names the list by its query, so other filters make another list', async () => {
		queryClient = createQueryClient()
		const keyed = (queryKey: string[]) =>
			renderHook(() => usePaginatedQuery({ queryKey, fetchPage: pageFor, getItemKey }), {
				wrapper: queryClientWrapper(queryClient),
			})

		const first = await keyed(['list', 'sony'])
		const same = await keyed(['list', 'sony'])
		const other = await keyed(['list', 'jbl'])

		expect(first.result.current.listKey).toBe(same.result.current.listKey)
		expect(first.result.current.listKey).not.toBe(other.result.current.listKey)
	})
})
