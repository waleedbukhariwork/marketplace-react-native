import { queryKeyLabel, queryKeys } from '../queryKeys'

const VALUE = 'value-that-must-not-be-logged'

describe('queryKeyLabel', () => {
	it('names the request without its values', () => {
		expect(queryKeyLabel(queryKeys.orders.latestActive('user-1'))).toBe('orders.latest-active')
		expect(queryKeyLabel(queryKeys.wishlist.list('user-1'))).toBe('wishlist.list')
		expect(queryKeyLabel(queryKeys.catalog.suggestions('jane@example.com'))).toBe(
			'catalog.suggestions',
		)
		expect(queryKeyLabel(queryKeys.catalog.home)).toBe('catalog.home')
	})

	it('has no label for a missing or unknown key', () => {
		expect(queryKeyLabel(undefined)).toBeUndefined()
		expect(queryKeyLabel([VALUE, 42])).toBeUndefined()
	})

	it('keeps every fixed segment of every key and none of the values', () => {
		for (const group of Object.values(queryKeys)) {
			for (const entry of Object.values(group)) {
				const key: readonly unknown[] =
					typeof entry === 'function'
						? (entry as (...args: unknown[]) => readonly unknown[])(
								...Array.from({ length: entry.length }, () => VALUE),
							)
						: entry
				const fixed = key.filter((segment) => typeof segment === 'string' && segment !== VALUE)
				expect(queryKeyLabel(key)).toBe(fixed.join('.'))
			}
		}
	})
})
