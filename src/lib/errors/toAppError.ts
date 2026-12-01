import { isAuthApiError, isAuthError, isAuthRetryableFetchError } from '@supabase/supabase-js'

import { copy } from '@/i18n'

import { AppError, type AppErrorKind } from './AppError'

interface MappedError {
	kind: AppErrorKind
	userMessage: string
}

const AUTH_ERRORS: Record<string, MappedError> = {
	invalid_credentials: { kind: 'authentication', userMessage: copy.errors.invalidCredentials },
	email_not_confirmed: { kind: 'authentication', userMessage: copy.errors.emailNotConfirmed },
	user_already_exists: { kind: 'validation', userMessage: copy.errors.emailUnavailable },
	email_exists: { kind: 'validation', userMessage: copy.errors.emailUnavailable },
	weak_password: { kind: 'validation', userMessage: copy.errors.weakPassword },
	same_password: { kind: 'validation', userMessage: copy.errors.samePassword },
	otp_expired: { kind: 'authentication', userMessage: copy.errors.invalidCode },
	email_address_invalid: { kind: 'validation', userMessage: copy.errors.invalidEmail },
	validation_failed: { kind: 'validation', userMessage: copy.errors.invalidInput },
	signup_disabled: { kind: 'authorization', userMessage: copy.errors.signupDisabled },
	user_banned: { kind: 'authorization', userMessage: copy.errors.accountUnavailable },
	over_request_rate_limit: { kind: 'rate_limit', userMessage: copy.errors.rateLimited },
	over_email_send_rate_limit: { kind: 'rate_limit', userMessage: copy.errors.emailRateLimited },
	session_expired: { kind: 'authentication', userMessage: copy.errors.sessionExpired },
	session_not_found: { kind: 'authentication', userMessage: copy.errors.sessionExpired },
	refresh_token_not_found: { kind: 'authentication', userMessage: copy.errors.sessionExpired },
	request_timeout: { kind: 'timeout', userMessage: copy.errors.network },
}

const POSTGREST_ERRORS: Record<string, MappedError> = {
	'42501': { kind: 'authorization', userMessage: copy.errors.forbidden },
	PGRST301: { kind: 'authentication', userMessage: copy.errors.sessionExpired },
	PGRST303: { kind: 'authentication', userMessage: copy.errors.sessionExpired },
}

interface PostgrestLikeError {
	code: string
	message: string
	details: string | null
	hint: string | null
}

function isPostgrestError(error: unknown): error is PostgrestLikeError {
	return (
		typeof error === 'object' &&
		error !== null &&
		'code' in error &&
		'message' in error &&
		'details' in error &&
		'hint' in error
	)
}

function isNetworkFailure(error: unknown): error is TypeError {
	return error instanceof TypeError && /network|fetch/i.test(error.message)
}

export function toAppError(error: unknown): AppError {
	if (error instanceof AppError) return error

	if (isAuthRetryableFetchError(error)) {
		return new AppError(error.message, {
			kind: 'network',
			userMessage: copy.errors.network,
			status: error.status,
			cause: error,
		})
	}

	if (isAuthError(error)) {
		const mapped = error.code ? AUTH_ERRORS[error.code] : undefined
		const status = isAuthApiError(error) ? error.status : undefined
		return new AppError(error.message, {
			kind: mapped?.kind ?? (status === 429 ? 'rate_limit' : 'authentication'),
			userMessage: mapped?.userMessage ?? copy.errors.generic,
			code: error.code,
			status,
			cause: error,
		})
	}

	if (isPostgrestError(error)) {
		const mapped = POSTGREST_ERRORS[error.code]
		return new AppError(error.message, {
			kind: mapped?.kind ?? 'database',
			userMessage: mapped?.userMessage ?? copy.errors.generic,
			code: error.code,
			cause: error,
		})
	}

	if (isNetworkFailure(error)) {
		return new AppError(error.message, {
			kind: 'network',
			userMessage: copy.errors.network,
			cause: error,
		})
	}

	return new AppError(error instanceof Error ? error.message : 'Unknown error', {
		kind: 'unexpected',
		userMessage: copy.errors.generic,
		cause: error,
	})
}

/** User-facing message for any error value, or null when there is no error. */
export function getErrorMessage(error: unknown): string | null {
	return error ? toAppError(error).userMessage : null
}
