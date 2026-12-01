import { copy, formatMessage } from '..'

describe('formatMessage', () => {
	it('fills placeholders', () => {
		expect(formatMessage(copy.auth.greeting.named, { name: 'Ayesha' })).toBe('Hi, Ayesha')
		expect(formatMessage(copy.validation.passwordTooShort, { min: 8 })).toBe(
			'Use at least 8 characters',
		)
	})

	it('leaves unknown placeholders visible instead of printing "undefined"', () => {
		expect(formatMessage('Hello {name}', {})).toBe('Hello {name}')
	})
})

describe('copy catalog', () => {
	it('has no empty strings', () => {
		const leaves = (value: unknown): string[] =>
			typeof value === 'string'
				? [value]
				: Object.values(value as Record<string, unknown>).flatMap(leaves)
		expect(leaves(copy).filter((text) => text.trim() === '')).toEqual([])
	})
})
