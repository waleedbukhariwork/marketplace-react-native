import { z } from 'zod'

import { AppError } from '@/lib/errors'

import { createHttpClient } from '../httpClient'

function jsonResponse(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'Content-Type': 'application/json' },
	})
}

async function captureError(promise: Promise<unknown>): Promise<AppError> {
	try {
		await promise
	} catch (error) {
		if (error instanceof AppError) return error
		throw error
	}
	throw new Error('Expected promise to reject')
}

/** A fetch that only settles when the request's signal aborts. */
const hangingFetch: typeof fetch = (_input, init) =>
	new Promise((_resolve, reject) => {
		init?.signal?.addEventListener('abort', () => reject(init.signal?.reason))
	})

describe('createHttpClient', () => {
	it('builds the URL, sends JSON and validates the response with a schema', async () => {
		const fetchFn = jest.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
			jsonResponse({ id: 7, name: 'Phone' }),
		)
		const client = createHttpClient({
			baseUrl: 'https://api.example.com/v1',
			defaultHeaders: { 'X-Client': 'electra' },
			fetchFn,
		})

		const product = await client.post(
			'/products',
			{ name: 'Phone' },
			{
				query: { draft: true, skip: undefined },
				schema: z.object({ id: z.number(), name: z.string() }),
			},
		)

		expect(product).toEqual({ id: 7, name: 'Phone' })
		const [url, init] = fetchFn.mock.calls[0]!
		expect(url).toBe('https://api.example.com/v1/products?draft=true')
		expect(init?.method).toBe('POST')
		expect(init?.body).toBe(JSON.stringify({ name: 'Phone' }))
		expect(init?.headers).toMatchObject({
			'X-Client': 'electra',
			'Content-Type': 'application/json',
		})
	})

	it('adds a bearer token for authenticated requests', async () => {
		const fetchFn = jest.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
			jsonResponse({}),
		)
		const client = createHttpClient({
			baseUrl: 'https://api.example.com',
			getAccessToken: async () => 'token-123',
			fetchFn,
		})
		await client.get('/me', { auth: true })
		expect(fetchFn.mock.calls[0]![1]?.headers).toMatchObject({ Authorization: 'Bearer token-123' })
	})

	it('fails fast when auth is required but there is no token', async () => {
		const client = createHttpClient({
			baseUrl: 'https://api.example.com',
			getAccessToken: async () => null,
			fetchFn: jest.fn(),
		})
		expect((await captureError(client.get('/me', { auth: true }))).kind).toBe('authentication')
	})

	it('maps HTTP error statuses to typed errors without exposing the body', async () => {
		const client = createHttpClient({
			baseUrl: 'https://api.example.com',
			fetchFn: async () => jsonResponse({ message: 'internal stack trace' }, 403),
		})
		const error = await captureError(client.get('/secret'))
		expect(error.kind).toBe('authorization')
		expect(error.status).toBe(403)
		expect(error.userMessage).not.toContain('stack')
		expect(error.cause).toEqual({ message: 'internal stack trace' })
	})

	it('reports network failures', async () => {
		const client = createHttpClient({
			baseUrl: 'https://api.example.com',
			fetchFn: async () => {
				throw new TypeError('Network request failed')
			},
		})
		expect((await captureError(client.get('/x'))).kind).toBe('network')
	})

	it('reports caller cancellation via AbortSignal', async () => {
		const client = createHttpClient({ baseUrl: 'https://api.example.com', fetchFn: hangingFetch })
		const controller = new AbortController()
		const pending = captureError(client.get('/slow', { signal: controller.signal }))
		controller.abort()
		expect((await pending).kind).toBe('cancelled')
	})

	it('times out slow requests', async () => {
		const client = createHttpClient({
			baseUrl: 'https://api.example.com',
			fetchFn: hangingFetch,
			timeoutMs: 10,
		})
		expect((await captureError(client.get('/slow'))).kind).toBe('timeout')
	})

	it('rejects responses that do not match the schema', async () => {
		const client = createHttpClient({
			baseUrl: 'https://api.example.com',
			fetchFn: async () => jsonResponse({ id: 'not-a-number' }),
		})
		const error = await captureError(client.get('/x', { schema: z.object({ id: z.number() }) }))
		expect(error.kind).toBe('unexpected')
	})

	it('returns null for 204 responses', async () => {
		const client = createHttpClient({
			baseUrl: 'https://api.example.com',
			fetchFn: async () => new Response(null, { status: 204 }),
		})
		await expect(client.delete('/x')).resolves.toBeNull()
	})

	it('types responses as unknown unless a schema validates them', async () => {
		const client = createHttpClient({
			baseUrl: 'https://api.example.com',
			fetchFn: async () => jsonResponse({ id: 1 }),
		})

		const unvalidated = await client.get('/x')
		// @ts-expect-error an unvalidated response cannot be used as a typed value
		const id: number = unvalidated.id
		expect(id).toBe(1)

		const validated = await client.get('/x', { schema: z.object({ id: z.number() }) })
		const typedId: number = validated.id
		expect(typedId).toBe(1)
	})
})
