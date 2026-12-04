import { fireEvent, render, screen } from '@testing-library/react-native'

import { SwitchRow } from '../SwitchRow'

describe('SwitchRow', () => {
	it('is one switch named by its label, with the description as its hint', async () => {
		const onValueChange = jest.fn()
		await render(
			<SwitchRow
				label='Order updates'
				description='When an order ships.'
				value={false}
				onValueChange={onValueChange}
			/>,
		)

		const control = screen.getByRole('switch', { name: 'Order updates' })
		expect(control).not.toBeChecked()
		expect(control.props.accessibilityHint).toBe('When an order ships.')
		expect(screen.getAllByRole('switch')).toHaveLength(1)

		await fireEvent(control, 'valueChange', true)
		expect(onValueChange).toHaveBeenCalledWith(true)
	})
})
