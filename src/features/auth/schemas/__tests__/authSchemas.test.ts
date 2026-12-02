import { appConfig } from '@/config/app'
import { copy } from '@/i18n'

import {
	PASSWORD_REQUIREMENTS,
	newPasswordFormSchema,
	signInSchema,
	signUpSchema,
	verifyCodeSchema,
} from '../authSchemas'

const validSignUp = {
	fullName: 'Ayesha Khan',
	email: 'Ayesha@Example.com ',
	password: 'secret123',
	confirmPassword: 'secret123',
	accountType: 'customer' as const,
}

function fieldErrors(result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) {
	return (result.error?.issues ?? []).map((issue) => issue.path.join('.'))
}

describe('signUpSchema', () => {
	it('accepts valid input and normalises the email', () => {
		const result = signUpSchema.parse(validSignUp)
		expect(result.email).toBe('ayesha@example.com')
		expect(result.fullName).toBe('Ayesha Khan')
	})

	it('rejects mismatched password confirmation on the confirm field', () => {
		const result = signUpSchema.safeParse({ ...validSignUp, confirmPassword: 'secret124' })
		expect(result.success).toBe(false)
		expect(fieldErrors(result)).toEqual(['confirmPassword'])
		expect(result.error?.issues[0]?.message).toBe(copy.validation.passwordsDoNotMatch)
	})

	it.each([
		['too short', 'abc12'],
		['no digit', 'abcdefgh'],
		['no letter', '12345678'],
		['too long', `a1${'x'.repeat(71)}`],
	])('rejects a weak password (%s)', (_label, password) => {
		const result = signUpSchema.safeParse({ ...validSignUp, password, confirmPassword: password })
		expect(fieldErrors(result)).toContain('password')
	})

	it('rejects an invalid email', () => {
		expect(
			fieldErrors(signUpSchema.safeParse({ ...validSignUp, email: 'not-an-email' })),
		).toContain('email')
	})

	it('rejects an unknown account type', () => {
		expect(fieldErrors(signUpSchema.safeParse({ ...validSignUp, accountType: 'admin' }))).toContain(
			'accountType',
		)
	})

	it('rejects a blank name', () => {
		expect(fieldErrors(signUpSchema.safeParse({ ...validSignUp, fullName: '   ' }))).toContain(
			'fullName',
		)
	})
})

describe('signInSchema', () => {
	it('does not apply strength rules to existing passwords', () => {
		expect(signInSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true)
	})

	it('requires both fields', () => {
		const result = signInSchema.safeParse({ email: '', password: '' })
		expect(fieldErrors(result).sort()).toEqual(['email', 'password'])
	})
})

describe('verifyCodeSchema', () => {
	const code = (value: string) => verifyCodeSchema.safeParse({ code: value })

	it('requires exactly the configured number of digits', () => {
		expect(appConfig.auth.otpLength).toBe(6)
		expect(code('123456').success).toBe(true)
		expect(code('12345').success).toBe(false)
		expect(code('1234567').success).toBe(false)
	})

	it('strips separators from pasted codes', () => {
		expect(code('482 915').data).toEqual({ code: '482915' })
		expect(code(' 482-915 ').data).toEqual({ code: '482915' })
	})

	it('rejects input with too few digits after stripping', () => {
		const result = code('12a456')
		expect(result.success).toBe(false)
		expect(result.error?.issues[0]?.message).toBe('Enter the 6-digit code from your email')
	})
})

describe('newPasswordFormSchema', () => {
	it('requires matching passwords', () => {
		const result = newPasswordFormSchema.safeParse({
			password: 'newpass123',
			confirmPassword: 'newpass124',
		})
		expect(fieldErrors(result)).toEqual(['confirmPassword'])
	})

	it('applies the strength rules', () => {
		const result = newPasswordFormSchema.safeParse({ password: 'short', confirmPassword: 'short' })
		expect(fieldErrors(result)).toContain('password')
	})
})

describe('PASSWORD_REQUIREMENTS', () => {
	const met = (password: string) =>
		PASSWORD_REQUIREMENTS.filter((rule) => rule.isMet(password)).map((rule) => rule.key)

	it('mirrors the schema rules', () => {
		expect(met('')).toEqual([])
		expect(met('abcdefgh')).toEqual(['length', 'letter'])
		expect(met('abc12345')).toEqual(['length', 'letter', 'digit'])
	})

	it('agrees with newPasswordSchema on every sample', () => {
		for (const password of ['', 'abc', 'abcdefgh', '12345678', 'abc12345']) {
			const allMet = met(password).length === PASSWORD_REQUIREMENTS.length
			expect(newPasswordFormSchema.safeParse({ password, confirmPassword: password }).success).toBe(
				allMet,
			)
		}
	})
})
