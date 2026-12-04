import { render, screen } from '@testing-library/react-native'
import { StyleSheet, Text, type ViewProps } from 'react-native'

import { BottomBar } from '../BottomBar'

const mockInset = jest.fn<null, [ViewProps & { edges?: object }]>()

jest.mock('react-native-screens/experimental', () => ({
	SafeAreaView: (props: ViewProps & { edges?: object }) => {
		mockInset(props)
		return props.children
	},
}))

it('keeps its content clear of the tab bar and home indicator without growing', async () => {
	await render(
		<BottomBar>
			<Text>Checkout</Text>
		</BottomBar>,
	)

	const props = mockInset.mock.lastCall?.[0]
	expect(props?.edges).toEqual({ bottom: true })
	expect(StyleSheet.flatten(props?.style)).toMatchObject({ flex: 0 })
	expect(screen.getByText('Checkout')).toBeOnTheScreen()
})
