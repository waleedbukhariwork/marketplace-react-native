import { z } from 'zod'

import { copy, formatMessage } from '@/i18n'

// UX validation only; the server enforces its own rules. Keep in sync with supabase/config.toml.
export const PASSWORD_MIN_LENGTH = 8
// bcrypt ignores bytes beyond 72.
export const PASSWORD_MAX_LENGTH = 72
export const FULL_NAME_MAX_LENGTH = 100
export const EMAIL_MAX_LENGTH = 254

const v = copy.validation

export const PASSWORD_HINT = formatMessage(v.passwordHint, { min: PASSWORD_MIN_LENGTH })

export const accountTypeSchema = z.enum(['customer', 'vendor'])
export type AccountType = z.infer<typeof accountTypeSchema>

export const emailSchema = z
	.string()
	.trim()
	.min(1, v.emailRequired)
	.max(EMAIL_MAX_LENGTH, v.emailTooLong)
	.pipe(z.email(v.emailInvalid))
	.transform((value) => value.toLowerCase())

export const newPasswordSchema = z
	.string()
	.min(PASSWORD_MIN_LENGTH, formatMessage(v.passwordTooShort, { min: PASSWORD_MIN_LENGTH }))
	.max(PASSWORD_MAX_LENGTH, formatMessage(v.passwordTooLong, { max: PASSWORD_MAX_LENGTH }))
	.regex(/[A-Za-z]/, v.passwordNeedsLetter)
	.regex(/\d/, v.passwordNeedsDigit)

export const otpCodeSchema = z
	.string()
	.trim()
	.regex(/^\d{6,10}$/, v.codeInvalid)

const matchingPasswords = <T extends { password: string; confirmPassword: string }>(data: T) =>
	data.password === data.confirmPassword

export const signInSchema = z.object({
	email: emailSchema,
	// No strength rules: existing passwords may predate the current policy.
	password: z.string().min(1, v.passwordRequired),
})

export const signUpSchema = z
	.object({
		fullName: z
			.string()
			.trim()
			.min(2, v.fullNameRequired)
			.max(FULL_NAME_MAX_LENGTH, formatMessage(v.fullNameTooLong, { max: FULL_NAME_MAX_LENGTH })),
		email: emailSchema,
		password: newPasswordSchema,
		confirmPassword: z.string().min(1, v.confirmPasswordRequired),
		accountType: accountTypeSchema,
	})
	.refine(matchingPasswords, { path: ['confirmPassword'], message: v.passwordsDoNotMatch })

export const forgotPasswordSchema = z.object({ email: emailSchema })

export const resetPasswordSchema = z
	.object({
		code: otpCodeSchema,
		password: newPasswordSchema,
		confirmPassword: z.string().min(1, v.confirmPasswordRequired),
	})
	.refine(matchingPasswords, { path: ['confirmPassword'], message: v.passwordsDoNotMatch })

export const verifyEmailSchema = z.object({ code: otpCodeSchema })

export type SignInValues = z.output<typeof signInSchema>
export type SignUpValues = z.output<typeof signUpSchema>
export type ForgotPasswordValues = z.output<typeof forgotPasswordSchema>
export type ResetPasswordValues = z.output<typeof resetPasswordSchema>
