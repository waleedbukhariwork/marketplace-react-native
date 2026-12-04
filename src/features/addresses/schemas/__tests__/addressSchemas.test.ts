import { copy, formatMessage } from '@/i18n'

import { addressFormSchema, emptyAddressForm, normalizePakistaniMobile } from '../addressSchemas'

describe('normalizePakistaniMobile', () => {
	it.each([
		'0300 1234567',
		'300-1234567',
		'3001234567',
		'+92 300 1234567',
		'+92 0300 1234567',
		'+92 (0) 300 1234567',
		'0092 300 1234567',
		'92 300 1234567',
		'0300‑1234567',
		'0300–1234567',
		'0300 1234567',
		'٠٣٠٠ ١٢٣٤٥٦٧',
		'۰۳۰۰ ۱۲۳۴۵۶۷',
	])('reads %s as +923001234567', (input) => {
		expect(normalizePakistaniMobile(input)).toBe('+923001234567')
	})

	it.each(['0300 123456', '0400 1234567', '+44 300 1234567', '00 300 1234567'])(
		'leaves %s unchanged for validation to reject',
		(input) => {
			expect(normalizePakistaniMobile(input)).toBe(input)
		},
	)
})

describe('addressFormSchema', () => {
	const recipientNameError = (recipientName: string) =>
		addressFormSchema
			.safeParse({ ...emptyAddressForm, recipientName })
			.error?.issues.find((issue) => issue.path[0] === 'recipientName')?.message

	it('asks for a name when it is empty', () => {
		expect(recipientNameError('  ')).toBe(copy.validation.recipientNameRequired)
	})

	it('explains the minimum length for a one-character name', () => {
		expect(recipientNameError('A')).toBe(
			formatMessage(copy.validation.recipientNameTooShort, { min: 2 }),
		)
	})

	it('accepts a two-character name', () => {
		expect(recipientNameError('Al')).toBeUndefined()
	})
})
