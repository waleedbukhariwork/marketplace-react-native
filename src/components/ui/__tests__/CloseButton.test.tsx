import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { copy } from '@/i18n'
import { layout } from '@/theme'

import { CloseButton } from '../CloseButton'

it('is a labelled button with a full-size touch target', async () => {
	const onPress = jest.fn()
	await render(<CloseButton onPress={onPress} />)

	const button = screen.getByRole('button', { name: copy.common.close })
	expect(StyleSheet.flatten(button.props.style)).toMatchObject({
		width: layout.minTouchTarget,
		height: layout.minTouchTarget,
	})
	await fireEvent.press(button)
	expect(onPress).toHaveBeenCalledTimes(1)
})
