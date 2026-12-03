import { act, fireEvent, screen } from '@testing-library/react-native'
import { useLocalSearchParams } from 'expo-router'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { appConfig } from '@/config/app'
import { getSearchSuggestions } from '@/features/catalog/services/searchService'
import { copy } from '@/i18n'
import { renderWithQueryClient } from '@/test-utils/renderWithQueryClient'

import { SearchScreen } from '../SearchScreen'

jest.mock('expo-router', () => ({
	Stack: { Screen: () => null },
	router: { back: jest.fn(), push: jest.fn(), replace: jest.fn() },
	useLocalSearchParams: jest.fn(),
}))
jest.mock('@/features/catalog/services/searchService', () => ({
	getSearchSuggestions: jest.fn(),
	getSearchCorrection: jest.fn(),
}))

const metrics = {
	frame: { x: 0, y: 0, width: 390, height: 844 },
	insets: { top: 0, left: 0, right: 0, bottom: 0 },
}
const mockSuggestions = jest.mocked(getSearchSuggestions)

beforeEach(() => {
	jest.useFakeTimers()
	jest.mocked(useLocalSearchParams).mockReturnValue({})
	mockSuggestions.mockResolvedValue({ queries: [], category: null, products: [] })
})

afterEach(() => jest.useRealTimers())

const renderScreen = () =>
	renderWithQueryClient(
		<SafeAreaProvider initialMetrics={metrics}>
			<SearchScreen />
		</SafeAreaProvider>,
	)

it('asks for suggestions once the buyer pauses, not on every keystroke', async () => {
	await renderScreen()
	const field = screen.getByLabelText(copy.catalog.search.fieldLabel)

	for (const text of ['i', 'ip', 'iph', 'ipho', 'iphone']) {
		await fireEvent.changeText(field, text)
		await act(async () => jest.advanceTimersByTime(appConfig.search.suggestDebounceMs - 50))
	}
	expect(mockSuggestions).not.toHaveBeenCalled()

	await act(async () => jest.advanceTimersByTime(appConfig.search.suggestDebounceMs))
	expect(mockSuggestions).toHaveBeenCalledTimes(1)
	expect(mockSuggestions).toHaveBeenCalledWith('iphone', expect.any(AbortSignal))
})

it('sends nothing for a single character or for spaces alone', async () => {
	await renderScreen()
	const field = screen.getByLabelText(copy.catalog.search.fieldLabel)

	await fireEvent.changeText(field, 'i')
	await act(async () => jest.advanceTimersByTime(appConfig.search.suggestDebounceMs * 2))
	await fireEvent.changeText(field, '    ')
	await act(async () => jest.advanceTimersByTime(appConfig.search.suggestDebounceMs * 2))

	expect(mockSuggestions).not.toHaveBeenCalled()
})

it('sends one request for text that only differs in spacing', async () => {
	await renderScreen()
	const field = screen.getByLabelText(copy.catalog.search.fieldLabel)

	await fireEvent.changeText(field, 'galaxy  s25')
	await act(async () => jest.advanceTimersByTime(appConfig.search.suggestDebounceMs))
	await fireEvent.changeText(field, ' galaxy s25 ')
	await act(async () => jest.advanceTimersByTime(appConfig.search.suggestDebounceMs))

	expect(mockSuggestions).toHaveBeenCalledTimes(1)
	expect(mockSuggestions).toHaveBeenCalledWith('galaxy s25', expect.any(AbortSignal))
})
