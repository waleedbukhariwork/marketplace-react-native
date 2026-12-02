import { formatBadgeCount, formatDecimal } from '..'

describe('formatDecimal', () => {
	it('rounds to the given decimals with the catalog separators', () => {
		expect(formatDecimal(4.25, 1)).toBe('4.3')
		expect(formatDecimal(4, 1)).toBe('4.0')
		expect(formatDecimal(1234.56, 1)).toBe('1,234.6')
		expect(formatDecimal(0.04, 1)).toBe('0.0')
		expect(formatDecimal(-2.5, 0)).toBe('-3')
	})

	it('never prints a negative zero', () => {
		expect(formatDecimal(-0.01, 1)).toBe('0.0')
	})

	it('rejects values it cannot show', () => {
		expect(() => formatDecimal(Number.NaN, 1)).toThrow(RangeError)
	})
})

describe('formatBadgeCount', () => {
	it('shows counts up to 99 and caps larger ones', () => {
		expect(formatBadgeCount(7)).toBe('7')
		expect(formatBadgeCount(99)).toBe('99')
		expect(formatBadgeCount(100)).toBe('99+')
	})
})
