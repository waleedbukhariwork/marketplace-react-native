import { deviceKeys } from '@/lib/storage/deviceStore'
import { deviceStorage, deviceWrites } from '@/test-utils/kvStoreMock'

import { addGuestLine, clearGuestCart, getGuestCart, removeGuestLines } from '../guestCart'

beforeEach(() => {
	clearGuestCart()
	addGuestLine('variant-1', 1)
	addGuestLine('variant-2', 2)
	addGuestLine('variant-3', 3)
	deviceWrites.length = 0
})

describe('guest cart', () => {
	it('removes several lines in one write, keeping the others', () => {
		removeGuestLines(['variant-1', 'variant-3'])

		expect(getGuestCart()).toEqual([{ variantId: 'variant-2', quantity: 2 }])
		expect(deviceWrites).toEqual([deviceKeys.guestCart])
		expect(JSON.parse(deviceStorage.get(deviceKeys.guestCart) ?? 'null')).toEqual(getGuestCart())
	})

	it('empties the device cart and its saved value', () => {
		clearGuestCart()

		expect(getGuestCart()).toEqual([])
		expect(deviceStorage.has(deviceKeys.guestCart)).toBe(false)
	})
})
