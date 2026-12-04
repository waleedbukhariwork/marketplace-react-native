import { QueryClient } from '@tanstack/react-query'

// Every client a test creates, cleared after each test (jest.setup.ts) so no cache timer
// outlives it and holds the Jest worker open.
const clients = new Set<QueryClient>()

export function trackQueryClient(client: QueryClient): QueryClient {
	clients.add(client)
	return client
}

export function createTestQueryClient(): QueryClient {
	return trackQueryClient(
		new QueryClient({
			defaultOptions: {
				queries: { retry: false, gcTime: Infinity },
				mutations: { retry: false, gcTime: Infinity },
			},
		}),
	)
}

export function clearQueryClients(): void {
	clients.forEach((client) => client.clear())
	clients.clear()
}
