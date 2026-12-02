import { removeDeviceValue, writeDeviceValue } from '@/lib/storage/deviceStore'

import { addGuestLine, clearGuestCart, getGuestCart, removeGuestLines } from '../guestCart'

jest.mock('@/lib/storage/deviceStore', () => ({
	...jest.requireActual('@/lib/storage/deviceStore'),
	readDeviceValue: jest.fn(() => null),
	writeDeviceValue: jest.fn(),
	removeDeviceValue: jest.fn(),
}))

beforeEach(() => {
	clearGuestCart()
	addGuestLine('variant-1', 1)
	addGuestLine('variant-2', 2)
	addGuestLine('variant-3', 3)
	jest.clearAllMocks()
})

describe('guest cart', () => {
	it('removes several lines in one write, keeping the others', () => {
		removeGuestLines(['variant-1', 'variant-3'])
		expect(getGuestCart()).toEqual([{ variantId: 'variant-2', quantity: 2 }])
		expect(writeDeviceValue).toHaveBeenCalledTimes(1)
	})

	it('empties the device cart and its saved value', () => {
		clearGuestCart()
		expect(getGuestCart()).toEqual([])
		expect(removeDeviceValue).toHaveBeenCalledWith('cart.guest.v1')
	})
})
