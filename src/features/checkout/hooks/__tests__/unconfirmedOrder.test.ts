import { appConfig } from '@/config/app'

import {
	forgetUnconfirmedOrder,
	getUnconfirmedOrder,
	rememberUnconfirmedOrder,
} from '../unconfirmedOrder'

const request = {
	idempotencyKey: '0b6f9c1e-2a3d-4e5f-8a7b-9c0d1e2f3a4b',
	addressId: '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f',
	expectedTotalMinor: 12_499_900,
}

afterEach(() => {
	forgetUnconfirmedOrder('user-a')
	jest.useRealTimers()
})

describe('unconfirmed order', () => {
	it('belongs to the account that sent it', () => {
		rememberUnconfirmedOrder('user-a', request)
		expect(getUnconfirmedOrder('user-a')).toEqual(request)
		expect(getUnconfirmedOrder('user-b')).toBeNull()
		expect(getUnconfirmedOrder(null)).toBeNull()
	})

	it('expires after its window', () => {
		jest.useFakeTimers({ now: 0 })
		rememberUnconfirmedOrder('user-a', request)
		jest.setSystemTime(appConfig.checkout.unconfirmedAttemptTtlMs)
		expect(getUnconfirmedOrder('user-a')).toEqual(request)
		jest.setSystemTime(appConfig.checkout.unconfirmedAttemptTtlMs + 1)
		expect(getUnconfirmedOrder('user-a')).toBeNull()
	})

	it('is forgotten once the outcome is known, only for that account', () => {
		rememberUnconfirmedOrder('user-a', request)
		forgetUnconfirmedOrder('user-b')
		expect(getUnconfirmedOrder('user-a')).toEqual(request)
		forgetUnconfirmedOrder('user-a')
		expect(getUnconfirmedOrder('user-a')).toBeNull()
	})
})
