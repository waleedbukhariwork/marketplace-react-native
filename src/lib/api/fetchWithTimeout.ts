import { appConfig } from '@/config/app'

export class TimeoutError extends Error {
	constructor(timeoutMs: number) {
		super(`Request timed out after ${timeoutMs}ms`)
		this.name = 'TimeoutError'
	}
}

/** `fetch` with a timeout that also honours the caller's AbortSignal. */
export async function fetchWithTimeout(
	input: RequestInfo | URL,
	init: RequestInit = {},
	timeoutMs: number = appConfig.network.requestTimeoutMs,
	fetchFn: typeof fetch = fetch,
): Promise<Response> {
	const controller = new AbortController()
	const callerSignal = init.signal ?? undefined
	let timedOut = false

	const onCallerAbort = () => controller.abort(callerSignal?.reason)
	if (callerSignal?.aborted) onCallerAbort()
	else callerSignal?.addEventListener('abort', onCallerAbort, { once: true })

	const timer = setTimeout(() => {
		timedOut = true
		controller.abort(new TimeoutError(timeoutMs))
	}, timeoutMs)

	try {
		return await fetchFn(input, { ...init, signal: controller.signal })
	} catch (error) {
		if (timedOut) throw new TimeoutError(timeoutMs)
		throw error
	} finally {
		clearTimeout(timer)
		callerSignal?.removeEventListener('abort', onCallerAbort)
	}
}
