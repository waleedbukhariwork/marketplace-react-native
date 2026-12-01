import { copy } from '@/i18n'

import { resetPasswordSchema, signInSchema, signUpSchema, verifyEmailSchema } from '../authSchemas'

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

describe('code-based schemas', () => {
	it('accepts a 6 digit code and rejects anything else', () => {
		expect(verifyEmailSchema.safeParse({ code: ' 123456 ' }).success).toBe(true)
		expect(verifyEmailSchema.safeParse({ code: '12a456' }).success).toBe(false)
		expect(verifyEmailSchema.safeParse({ code: '123' }).success).toBe(false)
	})

	it('requires matching new passwords on reset', () => {
		const result = resetPasswordSchema.safeParse({
			code: '123456',
			password: 'newpass123',
			confirmPassword: 'newpass124',
		})
		expect(fieldErrors(result)).toEqual(['confirmPassword'])
	})
})
