import { act, renderHook } from '@testing-library/react-native'

import { deviceKeys } from '@/lib/storage/deviceStore'
import { deviceStorage, deviceWrites } from '@/test-utils/kvStoreMock'

import { clearBrowsingHistory } from '../browsingHistory'
import { recordProductView, useRecentlyViewed } from '../recentlyViewed'
import { recordSearch, useRecentSearches } from '../recentSearches'

const PRODUCT_ID = '6f1c2b8e-4a5d-4c3e-9b7a-1d2e3f4a5b6c'

describe('clearBrowsingHistory', () => {
	it('empties recent searches and recently viewed, in memory and on the device', async () => {
		recordSearch('iphone 16')
		recordProductView({ productId: PRODUCT_ID, slug: 'iphone-16', category: null })
		const searches = await renderHook(() => useRecentSearches())
		const viewed = await renderHook(() => useRecentlyViewed())
		expect(searches.result.current).toEqual(['iphone 16'])
		expect(viewed.result.current).toHaveLength(1)

		await act(async () => clearBrowsingHistory())

		expect(searches.result.current).toEqual([])
		expect(viewed.result.current).toEqual([])
		expect(deviceStorage.has(deviceKeys.recentSearches)).toBe(false)
		expect(deviceStorage.has(deviceKeys.recentlyViewed)).toBe(false)
	})

	it('leaves the device untouched when there is nothing to clear', () => {
		deviceWrites.length = 0
		clearBrowsingHistory()
		expect(deviceWrites).toEqual([])
	})
})
