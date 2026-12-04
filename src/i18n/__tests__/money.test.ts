import { discountPercent, formatMoney, priceAccessibilityText } from '../money'

describe('formatMoney', () => {
	it('drops the fraction from whole amounts and groups thousands', () => {
		expect(formatMoney(12499900, 'PKR')).toBe('Rs\u00a0124,999')
	})

	it('keeps paisa when there are any, and signs refunds', () => {
		expect(formatMoney(12345, 'PKR')).toBe('Rs\u00a0123.45')
		expect(formatMoney(-100050, 'PKR')).toBe('Rs\u00a0-1,000.50')
	})
})

describe('discountPercent', () => {
	it('rounds down so a saving is never overstated', () => {
		expect(discountPercent(9999900, 11999900)).toBe(16)
	})

	it('is null without a real saving', () => {
		expect(discountPercent(100, null)).toBeNull()
		expect(discountPercent(100, 100)).toBeNull()
		expect(discountPercent(1000, 1005)).toBeNull()
	})
})

describe('priceAccessibilityText', () => {
	it('reads the earlier price and saving when there is one', () => {
		expect(priceAccessibilityText(9999900, 11999900, 'PKR')).toBe(
			`${formatMoney(9999900, 'PKR')}, was ${formatMoney(11999900, 'PKR')}, 16% off`,
		)
	})

	it('reads only the price otherwise', () => {
		expect(priceAccessibilityText(9999900, null, 'PKR')).toBe(formatMoney(9999900, 'PKR'))
	})
})
