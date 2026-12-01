import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react-native'
import type { ReactElement, ReactNode } from 'react'

import { AuthProvider } from '@/features/auth/providers/AuthProvider'

export function createTestQueryClient(): QueryClient {
	return new QueryClient({
		defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
	})
}

export function TestProviders({
	children,
	queryClient = createTestQueryClient(),
}: {
	children: ReactNode
	queryClient?: QueryClient
}) {
	return (
		<QueryClientProvider client={queryClient}>
			<AuthProvider>{children}</AuthProvider>
		</QueryClientProvider>
	)
}

export function renderWithProviders(ui: ReactElement, queryClient?: QueryClient) {
	return render(<TestProviders queryClient={queryClient}>{ui}</TestProviders>)
}
