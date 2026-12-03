import { render, screen } from '@testing-library/react-native'
import { useEffect } from 'react'
import { Text } from 'react-native'

import type { PaginatedQuery } from '@/lib/query/usePaginatedQuery'

import { PaginatedList } from '../PaginatedList'

const mounts = jest.fn()

function Row({ label }: { label: string }) {
	useEffect(() => mounts(label), [label])
	return <Text>{label}</Text>
}

const query = (listKey: string, items: string[]): PaginatedQuery<string> => ({
	items,
	getItemKey: (item) => item,
	listKey,
	status: 'ready',
	error: null,
	refreshError: null,
	nextPageError: null,
	hasNextPage: false,
	isFetchingNextPage: false,
	isPaused: false,
	isRefreshing: false,
	isRetrying: false,
	loadMore: jest.fn(),
	retryNextPage: jest.fn(),
	refresh: jest.fn(() => Promise.resolve()),
	retry: jest.fn(),
})

const list = (listQuery: PaginatedQuery<string>) => (
	<PaginatedList
		query={listQuery}
		renderItem={(item) => <Row label={item} />}
		skeleton={<Text>loading</Text>}
		empty={{ icon: { ios: 'tray', android: 'inbox', web: 'inbox' }, title: 'Nothing here' }}
	/>
)

beforeEach(() => mounts.mockClear())

it('starts a new list (from the top) when its query changes, even with the same rows', async () => {
	const view = await render(list(query('["list",{"brand":"sony"}]', ['phone'])))
	expect(mounts).toHaveBeenCalledTimes(1)

	await view.rerender(list(query('["list",{}]', ['phone'])))

	expect(screen.getByText('phone')).toBeOnTheScreen()
	expect(mounts).toHaveBeenCalledTimes(2)
})

it('keeps the same list while only its rows change (paging, refresh)', async () => {
	const view = await render(list(query('["list",{}]', ['phone'])))

	await view.rerender(list(query('["list",{}]', ['phone', 'tablet'])))

	expect(screen.getByText('tablet')).toBeOnTheScreen()
	expect(mounts.mock.calls).toEqual([['phone'], ['tablet']])
})
