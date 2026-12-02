import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { render } from '@testing-library/react-native'
import type { ReactElement } from 'react'

import { createTestQueryClient } from './queryClients'

/** Renders with a query cache only, for screens whose session hooks a test mocks. */
export function renderWithQueryClient(
	ui: ReactElement,
	queryClient: QueryClient = createTestQueryClient(),
) {
	return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
}
