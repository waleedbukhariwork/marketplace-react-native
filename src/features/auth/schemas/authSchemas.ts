import { z } from 'zod'

import { appConfig } from '@/config/app'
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

const HAS_LETTER = /[A-Za-z]/
const HAS_DIGIT = /\d/

export const newPasswordSchema = z
	.string()
	.min(PASSWORD_MIN_LENGTH, formatMessage(v.passwordTooShort, { min: PASSWORD_MIN_LENGTH }))
	.max(PASSWORD_MAX_LENGTH, formatMessage(v.passwordTooLong, { max: PASSWORD_MAX_LENGTH }))
	.regex(HAS_LETTER, v.passwordNeedsLetter)
	.regex(HAS_DIGIT, v.passwordNeedsDigit)

export interface PasswordRequirement {
	key: 'length' | 'letter' | 'digit'
	label: string
	isMet: (password: string) => boolean
}

/** The same rules as `newPasswordSchema`, as a checklist for live feedback. */
export const PASSWORD_REQUIREMENTS: readonly PasswordRequirement[] = [
	{
		key: 'length',
		label: formatMessage(v.passwordRuleLength, { min: PASSWORD_MIN_LENGTH }),
		isMet: (password) => password.length >= PASSWORD_MIN_LENGTH,
	},
	{ key: 'letter', label: v.passwordRuleLetter, isMet: (password) => HAS_LETTER.test(password) },
	{ key: 'digit', label: v.passwordRuleDigit, isMet: (password) => HAS_DIGIT.test(password) },
]

const OTP_LENGTH = appConfig.auth.otpLength

// Pasted codes often carry spaces or dashes ("482 915"); only the digits matter.
export const otpCodeSchema = z
	.string()
	.transform((value) => value.replace(/\D/g, ''))
	.pipe(
		z
			.string()
			.regex(
				new RegExp(`^\\d{${OTP_LENGTH}}$`),
				formatMessage(v.codeInvalid, { length: OTP_LENGTH }),
			),
	)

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

export const verifyCodeSchema = z.object({ code: otpCodeSchema })

export const newPasswordFormSchema = z
	.object({
		password: newPasswordSchema,
		confirmPassword: z.string().min(1, v.confirmPasswordRequired),
	})
	.refine(matchingPasswords, { path: ['confirmPassword'], message: v.passwordsDoNotMatch })

export const profileFormSchema = z.object({
	// Matches the `profiles.full_name` check (1 to 100 characters).
	fullName: z
		.string()
		.trim()
		.min(1, v.fullNameRequired)
		.max(FULL_NAME_MAX_LENGTH, formatMessage(v.fullNameTooLong, { max: FULL_NAME_MAX_LENGTH })),
})

export const changePasswordFormSchema = z
	.object({
		// No strength rules: the current password may predate the current policy.
		currentPassword: z.string().min(1, v.currentPasswordRequired),
		password: newPasswordSchema,
		confirmPassword: z.string().min(1, v.confirmPasswordRequired),
	})
	.refine(matchingPasswords, { path: ['confirmPassword'], message: v.passwordsDoNotMatch })
	.refine((data) => data.password !== data.currentPassword, {
		path: ['password'],
		message: v.passwordUnchanged,
	})

const DELETE_CONFIRMATION_WORD = copy.deleteAccount.confirmWord

export function isDeleteConfirmation(value: string): boolean {
	return value.trim() === DELETE_CONFIRMATION_WORD
}

export const deleteAccountFormSchema = z.object({
	confirmation: z.string().refine(isDeleteConfirmation, {
		message: formatMessage(v.deleteConfirmationMismatch, { word: DELETE_CONFIRMATION_WORD }),
	}),
})

export type SignInValues = z.output<typeof signInSchema>
export type SignUpValues = z.output<typeof signUpSchema>
export type ForgotPasswordValues = z.output<typeof forgotPasswordSchema>
export type VerifyCodeValues = z.output<typeof verifyCodeSchema>
export type NewPasswordValues = z.output<typeof newPasswordFormSchema>
export type ProfileFormValues = z.output<typeof profileFormSchema>
export type ChangePasswordValues = z.output<typeof changePasswordFormSchema>
export type DeleteAccountValues = z.output<typeof deleteAccountFormSchema>
