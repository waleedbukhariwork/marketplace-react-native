export type AppErrorKind =
	| 'validation'
	| 'authentication'
	| 'authorization'
	| 'not_found'
	| 'rate_limit'
	| 'network'
	| 'timeout'
	| 'cancelled'
	| 'database'
	| 'configuration'
	| 'unexpected'

/** A response arrived but did not match the expected shape: what the server did is unknown. */
export const INVALID_RESPONSE_CODE = 'invalid_response'

/** SQLSTATE every paginated function raises for a cursor it can no longer honour (ADR-030). */
export const INVALID_CURSOR_CODE = 'EL100'

export interface AppErrorOptions {
	kind: AppErrorKind
	/** Safe to show to users. `message` and `cause` are for logs only. */
	userMessage: string
	code?: string
	status?: number
	/** The record a domain error is about (e.g. the cart line's variant id), as sent by the server. */
	subjectId?: string
	cause?: unknown
}

export class AppError extends Error {
	readonly kind: AppErrorKind
	readonly userMessage: string
	readonly code?: string
	readonly status?: number
	readonly subjectId?: string

	constructor(message: string, options: AppErrorOptions) {
		super(message, { cause: options.cause })
		this.name = 'AppError'
		this.kind = options.kind
		this.userMessage = options.userMessage
		this.code = options.code
		this.status = options.status
		this.subjectId = options.subjectId
	}
}

export function isAppError(error: unknown): error is AppError {
	return error instanceof AppError
}
