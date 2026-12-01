import { appConfig } from '@/config/app'
import { copy } from '@/i18n'
import { AppError, type AppErrorKind } from '@/lib/errors'

import { TimeoutError, fetchWithTimeout } from './fetchWithTimeout'

/** Client for external REST APIs. Supabase must go through `@/lib/supabase/client` instead. */

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
export type QueryParams = Record<string, string | number | boolean | null | undefined>

export interface ResponseParser<T> {
	parse(data: unknown): T
}

export interface HttpClientConfig {
	baseUrl: string
	defaultHeaders?: Record<string, string>
	getAccessToken?: () => Promise<string | null>
	timeoutMs?: number
	fetchFn?: typeof fetch
}

export interface RequestOptions {
	method?: HttpMethod
	query?: QueryParams
	body?: unknown
	headers?: Record<string, string>
	signal?: AbortSignal
	timeoutMs?: number
	auth?: boolean
}

/** A typed result requires a runtime-validated response (e.g. a Zod schema). */
export type TypedRequestOptions<T> = RequestOptions & { schema: ResponseParser<T> }

type MethodOptions = Omit<RequestOptions, 'method' | 'body'>
type TypedMethodOptions<T> = MethodOptions & { schema: ResponseParser<T> }

type BodylessMethod = {
	<T>(path: string, options: TypedMethodOptions<T>): Promise<T>
	(path: string, options?: MethodOptions): Promise<unknown>
}

type BodyMethod = {
	<T>(path: string, body: unknown, options: TypedMethodOptions<T>): Promise<T>
	(path: string, body?: unknown, options?: MethodOptions): Promise<unknown>
}

export interface HttpClient {
	request<T>(path: string, options: TypedRequestOptions<T>): Promise<T>
	request(path: string, options?: RequestOptions): Promise<unknown>
	get: BodylessMethod
	delete: BodylessMethod
	post: BodyMethod
	put: BodyMethod
	patch: BodyMethod
}

const STATUS_KINDS: Record<number, AppErrorKind> = {
	400: 'validation',
	401: 'authentication',
	403: 'authorization',
	404: 'not_found',
	408: 'timeout',
	422: 'validation',
	429: 'rate_limit',
}

const KIND_MESSAGES: Partial<Record<AppErrorKind, string>> = {
	authentication: copy.errors.sessionExpired,
	authorization: copy.errors.forbidden,
	not_found: copy.errors.notFound,
	rate_limit: copy.errors.rateLimited,
	network: copy.errors.network,
	timeout: copy.errors.network,
	validation: copy.errors.invalidInput,
}

function httpError(
	message: string,
	kind: AppErrorKind,
	extra?: { status?: number; cause?: unknown },
) {
	return new AppError(message, {
		kind,
		userMessage: KIND_MESSAGES[kind] ?? copy.errors.generic,
		...extra,
	})
}

function buildUrl(baseUrl: string, path: string, query?: QueryParams): string {
	const url = new URL(path.replace(/^\//, ''), baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`)
	for (const [key, value] of Object.entries(query ?? {})) {
		if (value !== undefined && value !== null) url.searchParams.append(key, String(value))
	}
	return url.toString()
}

async function readBody(response: Response): Promise<unknown> {
	if (response.status === 204 || response.status === 205) return null
	const text = await response.text()
	if (!text) return null
	if (!(response.headers.get('content-type') ?? '').includes('json')) return text
	try {
		return JSON.parse(text)
	} catch (cause) {
		throw httpError('Malformed JSON response', 'unexpected', { status: response.status, cause })
	}
}

export function createHttpClient(config: HttpClientConfig): HttpClient {
	const fetchFn = config.fetchFn ?? fetch

	async function execute(
		path: string,
		options: RequestOptions,
		schema?: ResponseParser<unknown>,
	): Promise<unknown> {
		const { method = 'GET', query, body, headers, signal, auth = false } = options
		const timeoutMs = options.timeoutMs ?? config.timeoutMs ?? appConfig.network.requestTimeoutMs

		const finalHeaders: Record<string, string> = {
			Accept: 'application/json',
			...config.defaultHeaders,
			...headers,
		}
		if (body !== undefined) finalHeaders['Content-Type'] = 'application/json'
		if (auth) {
			const token = await config.getAccessToken?.()
			if (!token) throw httpError('No access token for authenticated request', 'authentication')
			finalHeaders.Authorization = `Bearer ${token}`
		}

		let response: Response
		try {
			response = await fetchWithTimeout(
				buildUrl(config.baseUrl, path, query),
				{
					method,
					headers: finalHeaders,
					body: body === undefined ? undefined : JSON.stringify(body),
					signal,
				},
				timeoutMs,
				fetchFn,
			)
		} catch (cause) {
			if (cause instanceof TimeoutError) throw httpError(cause.message, 'timeout', { cause })
			if (signal?.aborted) throw httpError('Request cancelled', 'cancelled', { cause })
			throw httpError('Network request failed', 'network', { cause })
		}

		const data = await readBody(response)

		if (!response.ok) {
			// The body is kept as `cause` for logs only; it is never shown to users.
			throw httpError(
				`HTTP ${response.status} ${method} ${path}`,
				STATUS_KINDS[response.status] ?? 'unexpected',
				{ status: response.status, cause: data },
			)
		}

		if (!schema) return data
		try {
			return schema.parse(data)
		} catch (cause) {
			throw httpError(`Invalid response for ${method} ${path}`, 'unexpected', {
				status: response.status,
				cause,
			})
		}
	}

	const request = (path: string, options: Partial<TypedRequestOptions<unknown>> = {}) => {
		const { schema, ...rest } = options
		return execute(path, rest, schema)
	}
	const bodyless =
		(method: HttpMethod) =>
		(path: string, options: Partial<TypedMethodOptions<unknown>> = {}) =>
			request(path, { ...options, method })
	const withBody =
		(method: HttpMethod) =>
		(path: string, body?: unknown, options: Partial<TypedMethodOptions<unknown>> = {}) =>
			request(path, { ...options, method, body })

	// Overloads are declared on HttpClient; at runtime every method returns the validated value.
	return {
		request,
		get: bodyless('GET'),
		delete: bodyless('DELETE'),
		post: withBody('POST'),
		put: withBody('PUT'),
		patch: withBody('PATCH'),
	} as HttpClient
}
