import { isAuthApiError, isAuthError, isAuthRetryableFetchError } from '@supabase/supabase-js'

import { appConfig } from '@/config/app'
import { copy, formatMessage } from '@/i18n'

import { AppError, INVALID_CURSOR_CODE, type AppErrorKind } from './AppError'

interface MappedError {
	kind: AppErrorKind
	userMessage: string
}

const AUTH_ERRORS: Record<string, MappedError> = {
	invalid_credentials: { kind: 'authentication', userMessage: copy.errors.invalidCredentials },
	email_not_confirmed: { kind: 'authentication', userMessage: copy.errors.emailNotConfirmed },
	user_already_exists: { kind: 'validation', userMessage: copy.errors.accountExists },
	email_exists: { kind: 'validation', userMessage: copy.errors.accountExists },
	weak_password: { kind: 'validation', userMessage: copy.errors.weakPassword },
	same_password: { kind: 'validation', userMessage: copy.errors.samePassword },
	// Password change with `require_current_password` on (docs/SECURITY.md).
	current_password_invalid: {
		kind: 'validation',
		userMessage: copy.errors.currentPasswordIncorrect,
	},
	current_password_required: {
		kind: 'validation',
		userMessage: copy.errors.currentPasswordRequired,
	},
	// Only if `secure_password_change` is on, for a session older than 24 hours: a fresh sign-in passes.
	reauthentication_needed: {
		kind: 'authentication',
		userMessage: copy.errors.reauthenticationNeeded,
	},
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
	// Expected after a server change; lists restart silently.
	[INVALID_CURSOR_CODE]: { kind: 'validation', userMessage: copy.errors.listChanged },
	EL001: { kind: 'validation', userMessage: copy.errors.priceChanged },
	EL002: { kind: 'validation', userMessage: copy.errors.outOfStock },
	EL003: { kind: 'validation', userMessage: copy.errors.quantityLimit },
	EL004: { kind: 'validation', userMessage: copy.errors.codLimit },
	EL005: { kind: 'validation', userMessage: copy.errors.addressNotDeliverable },
	EL007: {
		kind: 'validation',
		userMessage: formatMessage(copy.errors.wishlistFull, { max: appConfig.wishlist.maxItems }),
	},
	EL008: { kind: 'validation', userMessage: copy.errors.productUnavailable },
	EL009: {
		kind: 'validation',
		userMessage: formatMessage(copy.errors.cartFull, { max: appConfig.cart.maxLines }),
	},
	EL010: {
		kind: 'validation',
		userMessage: formatMessage(copy.errors.addressBookFull, {
			max: appConfig.addresses.maxPerBuyer,
		}),
	},
	EL011: { kind: 'validation', userMessage: copy.errors.cartEmpty },
	// The idempotency key already placed an order with another address or total.
	EL012: { kind: 'validation', userMessage: copy.errors.orderAlreadyPlaced },
	EL013: { kind: 'validation', userMessage: copy.errors.accountHasOpenOrders },
	// `.single()` found no row: deleted, or never the caller's (RLS).
	PGRST116: { kind: 'not_found', userMessage: copy.errors.notFound },
	PGRST301: { kind: 'authentication', userMessage: copy.errors.sessionExpired },
	PGRST303: { kind: 'authentication', userMessage: copy.errors.sessionExpired },
}

// Refusals whose DETAIL names the reason (a fixed token, never free text).
const POSTGREST_DETAIL_ERRORS: Record<string, Record<string, MappedError>> = {
	EL004: {
		cod_open_limit: { kind: 'validation', userMessage: copy.errors.codOpenLimit },
		cod_total_limit: { kind: 'validation', userMessage: copy.errors.codTotalLimit },
	},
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

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Domain errors (`EL…`) may name a record in DETAIL; nothing else from the server is kept. */
function subjectIdOf(error: PostgrestLikeError): string | undefined {
	return error.code.startsWith('EL') && error.details && UUID.test(error.details)
		? error.details.toLowerCase()
		: undefined
}

function isNetworkFailure(error: unknown): error is TypeError {
	return error instanceof TypeError && /network|fetch/i.test(error.message)
}

/** `httpStatus` is the PostgREST response's status: a PostgREST error does not carry it. */
export function toAppError(error: unknown, httpStatus?: number): AppError {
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
		const mapped =
			(error.details ? POSTGREST_DETAIL_ERRORS[error.code]?.[error.details] : undefined) ??
			POSTGREST_ERRORS[error.code]
		return new AppError(error.message, {
			kind: mapped?.kind ?? 'database',
			userMessage: mapped?.userMessage ?? copy.errors.generic,
			code: error.code,
			status: httpStatus,
			subjectId: subjectIdOf(error),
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
