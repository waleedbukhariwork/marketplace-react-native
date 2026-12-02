import {
	onlineManager,
	QueryClientProvider,
	useQuery,
	type QueryClient,
} from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'

import { copy } from '@/i18n'
import { createTestQueryClient } from '@/test-utils/renderWithProviders'

import { QueryStateView, type QueryStateViewProps } from '../QueryStateView'

type ViewOptions = Omit<QueryStateViewProps<string>, 'query' | 'children'>

let queryClient: QueryClient

function Harness({ queryFn, options }: { queryFn: () => Promise<string>; options: ViewOptions }) {
	const query = useQuery({ queryKey: ['harness'], queryFn })
	return (
		<QueryStateView query={query} {...options}>
			{(data) => <Text>{data}</Text>}
		</QueryStateView>
	)
}

const renderHarness = (queryFn: () => Promise<string>, options: ViewOptions = {}) => {
	queryClient = createTestQueryClient()
	return render(
		<QueryClientProvider client={queryClient}>
			<Harness queryFn={queryFn} options={options} />
		</QueryClientProvider>,
	)
}

afterEach(() => {
	queryClient.clear()
	onlineManager.setOnline(true)
})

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

	it('keeps the content, with a notice, when a refresh fails', async () => {
		const queryFn = jest
			.fn<Promise<string>, []>()
			.mockResolvedValueOnce('loaded')
			.mockRejectedValueOnce(new Error('internal detail'))
		await renderHarness(queryFn)
		expect(await screen.findByText('loaded')).toBeOnTheScreen()

		await act(async () => {
			await queryClient.refetchQueries({ queryKey: ['harness'] })
		})

		expect(await screen.findByText(copy.errors.generic)).toBeOnTheScreen()
		expect(screen.getByText('loaded')).toBeOnTheScreen()
		expect(screen.queryByRole('button', { name: copy.common.tryAgain })).toBeNull()
	})

	it('says it is offline instead of loading forever when the request is paused', async () => {
		onlineManager.setOnline(false)
		await renderHarness(async () => 'loaded', { skeleton: <Text>skeleton</Text> })

		expect(screen.getByText(copy.pagination.offlineTitle)).toBeOnTheScreen()
		expect(screen.queryByText('skeleton')).toBeNull()

		await act(async () => onlineManager.setOnline(true))
		expect(await screen.findByText('loaded')).toBeOnTheScreen()
	})

	it('shows the skeleton as one busy progress indicator while loading', async () => {
		await renderHarness(() => new Promise<string>(() => {}), {
			skeleton: <Text>skeleton</Text>,
			loadingLabel: 'Loading the thing',
		})

		const progress = screen.getByRole('progressbar', { name: 'Loading the thing' })
		expect(progress).toBeBusy()
		expect(screen.getByText('skeleton')).toBeOnTheScreen()
	})

	it('inline: shows a compact error with its title and a retry', async () => {
		const queryFn = jest
			.fn<Promise<string>, []>()
			.mockRejectedValueOnce(new Error('internal detail'))
			.mockResolvedValueOnce('recovered')
		await renderHarness(queryFn, { inline: true, errorTitle: 'Estimate didn’t load' })

		expect(await screen.findByRole('alert')).toHaveTextContent('Estimate didn’t load')
		await fireEvent.press(screen.getByRole('button', { name: copy.common.tryAgain }))
		expect(await screen.findByText('recovered')).toBeOnTheScreen()
	})

	it('inline: says it will load on reconnect while offline', async () => {
		onlineManager.setOnline(false)
		await renderHarness(async () => 'loaded', { inline: true })
		expect(screen.getByText(copy.pagination.offlineDescription)).toBeOnTheScreen()
		expect(screen.queryByText(copy.pagination.offlineTitle)).toBeNull()
	})
})
