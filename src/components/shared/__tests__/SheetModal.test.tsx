import { fireEvent, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'

import { copy } from '@/i18n'

import { SheetModal } from '../SheetModal'

it('shows the title and content, and closes from its button', async () => {
	const onClose = jest.fn()
	await render(
		<SheetModal title='Filters' onClose={onClose}>
			<Text>sheet content</Text>
		</SheetModal>,
	)

	expect(screen.getByRole('header', { name: 'Filters' })).toBeOnTheScreen()
	expect(screen.getByText('sheet content')).toBeOnTheScreen()

	await fireEvent.press(screen.getByRole('button', { name: copy.common.close }))
	expect(onClose).toHaveBeenCalledTimes(1)
})
