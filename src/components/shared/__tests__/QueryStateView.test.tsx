import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'

import { copy } from '@/i18n'
import { createTestQueryClient } from '@/test-utils/renderWithProviders'

import { QueryStateView } from '../QueryStateView'

function Harness({ queryFn }: { queryFn: () => Promise<string> }) {
	const query = useQuery({ queryKey: ['harness'], queryFn })
	return <QueryStateView query={query}>{(data) => <Text>{data}</Text>}</QueryStateView>
}

const renderHarness = (queryFn: () => Promise<string>) =>
	render(
		<QueryClientProvider client={createTestQueryClient()}>
			<Harness queryFn={queryFn} />
		</QueryClientProvider>,
	)

describe('QueryStateView', () => {
	it('shows a loader, then the content', async () => {
		await renderHarness(async () => 'loaded')
		expect(await screen.findByText('loaded')).toBeOnTheScreen()
	})

	it('shows a safe error with a working retry', async () => {
		const queryFn = jest
			.fn<Promise<string>, []>()
			.mockRejectedValueOnce(new Error('internal detail'))
			.mockResolvedValueOnce('recovered')
		await renderHarness(queryFn)

		expect(await screen.findByText(copy.errors.generic)).toBeOnTheScreen()
		expect(screen.queryByText('internal detail')).toBeNull()

		await fireEvent.press(screen.getByRole('button', { name: copy.common.tryAgain }))
		expect(await screen.findByText('recovered')).toBeOnTheScreen()
	})
})
