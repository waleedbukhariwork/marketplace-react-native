import { render, screen } from '@testing-library/react-native'

import { IconButton } from '../IconButton'

const icon = { ios: 'heart', android: 'favorite', web: 'favorite' } as const

describe('IconButton', () => {
	it('keeps its own role and disabled state over props passed through', async () => {
		await render(
			<IconButton
				icon={icon}
				accessibilityLabel='Save'
				disabled
				accessibilityRole='link'
				accessibilityState={{ disabled: false, selected: true }}
				onPress={jest.fn()}
			/>,
		)
		const button = screen.getByLabelText('Save')
		expect(button.props.accessibilityRole).toBe('button')
		expect(button.props.accessibilityState).toEqual({ disabled: true, selected: true })
	})

	it('caps a large badge count', async () => {
		await render(<IconButton icon={icon} accessibilityLabel='Cart, 120 items' badgeCount={120} />)
		expect(screen.getByText('99+', { includeHiddenElements: true })).toBeTruthy()
	})
})
