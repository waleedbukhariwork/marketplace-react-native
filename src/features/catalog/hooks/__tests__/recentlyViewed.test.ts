import { renderHook } from '@testing-library/react-native'

import { deviceKeys } from '@/lib/storage/deviceStore'
import { deviceStorage } from '@/test-utils/kvStoreMock'

import type * as RecentlyViewed from '../recentlyViewed'

const valid = {
	productId: '3f1c2a7e-9b4d-4c8e-a1f2-5d6e7f8a9b0c',
	slug: 'redmi-note-14',
	category: { slug: 'smartphones', name: 'Smartphones' },
}

describe('recently viewed storage', () => {
	it('keeps readable entries when one stored entry is no longer valid', async () => {
		const longName = { ...valid, category: { slug: 'phones', name: 'x'.repeat(120) } }
		deviceStorage.set(
			deviceKeys.recentlyViewed,
			JSON.stringify([valid, { productId: 'not-a-uuid' }, longName]),
		)

		// The store reads the device when its module first loads, so it is loaded only now.
		const { useRecentlyViewed } = jest.requireActual<typeof RecentlyViewed>('../recentlyViewed')
		const { result } = await renderHook(() => useRecentlyViewed())

		expect(result.current).toEqual([valid, longName])
	})
})
