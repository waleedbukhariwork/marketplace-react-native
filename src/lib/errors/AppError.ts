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

export interface AppErrorOptions {
	kind: AppErrorKind
	/** Safe to show to users. `message` and `cause` are for logs only. */
	userMessage: string
	code?: string
	status?: number
	cause?: unknown
}

export class AppError extends Error {
	readonly kind: AppErrorKind
	readonly userMessage: string
	readonly code?: string
	readonly status?: number

	constructor(message: string, options: AppErrorOptions) {
		super(message, { cause: options.cause })
		this.name = 'AppError'
		this.kind = options.kind
		this.userMessage = options.userMessage
		this.code = options.code
		this.status = options.status
	}
}

export function isAppError(error: unknown): error is AppError {
	return error instanceof AppError
}
