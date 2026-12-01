import { onlineManager } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { copy } from '@/i18n'

import { OfflineBanner } from '../OfflineBanner'

const metrics = {
	frame: { x: 0, y: 0, width: 390, height: 844 },
	insets: { top: 47, left: 0, right: 0, bottom: 34 },
}

afterEach(() => onlineManager.setOnline(true))

describe('OfflineBanner', () => {
	it('appears while offline and disappears on reconnect', async () => {
		await render(
			<SafeAreaProvider initialMetrics={metrics}>
				<OfflineBanner />
			</SafeAreaProvider>,
		)
		expect(screen.queryByTestId('offline-banner')).toBeNull()

		await act(async () => onlineManager.setOnline(false))
		expect(screen.getByText(copy.common.offline)).toBeOnTheScreen()

		await act(async () => onlineManager.setOnline(true))
		expect(screen.queryByTestId('offline-banner')).toBeNull()
	})
})
