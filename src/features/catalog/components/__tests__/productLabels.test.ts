import type { DeliveryEstimate } from '@/features/catalog/types'
import { formatMoney } from '@/i18n'

import {
	deliveryFeeText,
	freeOverText,
	ratingAccessibilityText,
	ratingSummaryText,
	ratingText,
} from '../productLabels'

const estimate = (feeMinor: number, freeOverMinor: number | null): DeliveryEstimate => ({
	city: { id: 'city-1', name: 'Lahore', province: 'Punjab' },
	earliestDate: '2026-12-04',
	latestDate: '2026-12-06',
	feeMinor,
	freeOverMinor,
	currency: 'PKR',
	codAvailable: true,
})

describe('rating text', () => {
	it('uses the catalog decimal formatter', () => {
		expect(ratingText(4.25)).toBe('4.3')
	})

	it('groups large counts', () => {
		expect(ratingSummaryText({ average: 4.5, count: 1234 })).toBe('4.5 (1,234)')
		expect(ratingAccessibilityText({ average: 4.5, count: 1234 })).toBe(
			'Rated 4.5 out of 5 from 1,234 ratings',
		)
	})

	it('reads a single rating in the singular', () => {
		expect(ratingAccessibilityText({ average: 5, count: 1 })).toBe(
			'Rated 5.0 out of 5 from 1 rating',
		)
	})
})

describe('delivery fee text', () => {
	it('shows the fee the server quoted, never deciding free delivery on the device', () => {
		expect(deliveryFeeText(estimate(25000, 500000))).toBe(
			`Delivery ${formatMoney(25000, 'PKR')}, charged once per order`,
		)
		expect(deliveryFeeText(estimate(0, null))).toBe('Free delivery')
	})

	it('shows the server threshold only when there is a fee to waive', () => {
		expect(freeOverText(estimate(25000, 500000))).toBe(
			`Free delivery on orders over ${formatMoney(500000, 'PKR')}`,
		)
		expect(freeOverText(estimate(25000, null))).toBeNull()
		expect(freeOverText(estimate(0, 500000))).toBeNull()
	})
})
