import { fireEvent, render, screen } from '@testing-library/react-native'

import { SectionHeader } from '../SectionHeader'

describe('SectionHeader', () => {
	it('announces its title as a header and offers its action by its full name', async () => {
		const onSeeAll = jest.fn()
		await render(
			<SectionHeader
				title='Shop by category'
				action={{ label: 'See all', accessibilityLabel: 'See all categories', onPress: onSeeAll }}
			/>,
		)

		expect(screen.getByRole('header', { name: 'Shop by category' })).toBeOnTheScreen()
		expect(screen.getByText('See all')).toBeOnTheScreen()
		await fireEvent.press(screen.getByRole('button', { name: 'See all categories' }))
		expect(onSeeAll).toHaveBeenCalledTimes(1)
	})

	it('names the action by its label when no fuller name is given', async () => {
		await render(
			<SectionHeader title='Recent' action={{ label: 'Clear all', onPress: jest.fn() }} />,
		)
		expect(screen.getByRole('button', { name: 'Clear all' })).toBeOnTheScreen()
	})

	it('renders only the title without an action', async () => {
		await render(<SectionHeader title='Popular' />)

		expect(screen.getByRole('header', { name: 'Popular' })).toBeOnTheScreen()
		expect(screen.queryByRole('button')).toBeNull()
	})
})
