import { createTestQueryClient } from '@/test-utils/renderWithProviders'

import { createPendingChanges } from '../pendingChanges'

const add = (total: number, change: number) => total + change
const key = ['counter']

function setup() {
	const queryClient = createTestQueryClient()
	queryClient.setQueryData(key, 10)
	return { queryClient, pending: createPendingChanges<number, number>(add) }
}

describe('createPendingChanges', () => {
	it('shows the accepted value with every pending change', () => {
		const { queryClient, pending } = setup()
		expect(pending.start(queryClient, key, 1)).toBe(11)
		expect(pending.start(queryClient, key, 2)).toBe(13)
	})

	it('drops only a failed change and keeps the later ones', () => {
		const { queryClient, pending } = setup()
		const first = 1
		const second = 2
		pending.start(queryClient, key, first)
		pending.start(queryClient, key, second)

		expect(pending.finish(queryClient, key, first)).toEqual({ shown: 12, idle: false })
	})

	it('builds on the value the server accepted and reports when nothing is pending', () => {
		const { queryClient, pending } = setup()
		pending.start(queryClient, key, 1)

		expect(pending.finish(queryClient, key, 1, () => 50)).toEqual({ shown: 50, idle: true })
	})

	it('keeps separate state per query key', () => {
		const { queryClient, pending } = setup()
		queryClient.setQueryData(['other'], 0)
		pending.start(queryClient, key, 1)

		expect(pending.start(queryClient, ['other'], 5)).toBe(5)
	})
})
