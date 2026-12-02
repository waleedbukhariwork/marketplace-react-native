import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { render } from '@testing-library/react-native'
import { useState, type ReactElement, type ReactNode } from 'react'

import { AuthProvider } from '@/features/auth/providers/AuthProvider'

import { createTestQueryClient } from './queryClients'

export { createTestQueryClient }

export function TestProviders({
	children,
	queryClient,
}: {
	children: ReactNode
	queryClient?: QueryClient
}) {
	const [ownClient] = useState(createTestQueryClient)
	return (
		<QueryClientProvider client={queryClient ?? ownClient}>
			<AuthProvider>{children}</AuthProvider>
		</QueryClientProvider>
	)
}

export function renderWithProviders(ui: ReactElement, queryClient?: QueryClient) {
	return render(<TestProviders queryClient={queryClient}>{ui}</TestProviders>)
}
