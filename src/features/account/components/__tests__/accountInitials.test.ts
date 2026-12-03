import { accountInitials } from '../accountInitials'

describe('accountInitials', () => {
	it('takes the first and last name', () => {
		expect(accountInitials('ayesha bibi khan', 'a@example.com')).toBe('AK')
		expect(accountInitials('  Bilal  ', null)).toBe('B')
	})

	it('falls back to the email, then to nothing', () => {
		expect(accountInitials('   ', 'zara@example.com')).toBe('Z')
		expect(accountInitials(null, undefined)).toBeNull()
	})

	it('keeps a letter made of two code units whole', () => {
		expect(accountInitials('𝒜li Raza', null)).toBe('𝒜R')
	})
})
