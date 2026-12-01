import { render, screen } from '@testing-library/react-native'
import { StyleSheet, Text } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { Screen } from '../Screen'

const metrics = {
	frame: { x: 0, y: 0, width: 390, height: 844 },
	insets: { top: 47, left: 0, right: 0, bottom: 34 },
}

async function renderScreen(centerContent: boolean) {
	await render(
		<SafeAreaProvider initialMetrics={metrics}>
			<Screen scroll centerContent={centerContent}>
				<Text>content</Text>
			</Screen>
		</SafeAreaProvider>,
	)
	return StyleSheet.flatten(screen.getByTestId('screen-scroll').props.contentContainerStyle)
}

describe('Screen', () => {
	it('centers short content vertically while still allowing tall content to scroll', async () => {
		expect(await renderScreen(true)).toMatchObject({ flexGrow: 1, justifyContent: 'center' })
	})

	it('top-aligns content by default', async () => {
		expect(await renderScreen(false)).not.toHaveProperty('justifyContent')
	})
})
