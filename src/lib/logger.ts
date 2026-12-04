import { isAppError } from './errors'

type LogContext = Record<string, string | number | boolean | null | undefined>
type ErrorReporter = (error: unknown, context?: LogContext) => void

let reporter: ErrorReporter | null = null

/** Attach monitoring (e.g. Sentry) here. Never pass tokens or personal data in context. */
export function setErrorReporter(next: ErrorReporter | null): void {
	reporter = next
}

export const logger = {
	error(message: string, error?: unknown, context?: LogContext): void {
		const summary = isAppError(error)
			? { kind: error.kind, code: error.code, status: error.status }
			: undefined
		if (__DEV__) console.error(`[electra] ${message}`, summary ?? error, context ?? '')
		// An AppError's message and cause can carry backend details, so monitoring gets the summary.
		const reported = summary || error === undefined ? new Error(message) : error
		reporter?.(reported, { message, ...summary, ...context })
	},
	warn(message: string, context?: LogContext): void {
		if (__DEV__) console.warn(`[electra] ${message}`, context ?? '')
	},
}
