import { fireEvent, render, screen } from '@testing-library/react-native'

import { SettingsRow } from '../SettingsRow'
import { SettingsSection } from '../SettingsSection'

const icon = { ios: 'heart', android: 'favorite', web: 'favorite' } as const

describe('SettingsRow', () => {
	it('is one button that reads its value after the label', async () => {
		const onPress = jest.fn()
		await render(<SettingsRow icon={icon} label='Wishlist' value='3 saved' onPress={onPress} />)

		expect(screen.getByText('3 saved')).toBeOnTheScreen()
		await fireEvent.press(screen.getByRole('button', { name: 'Wishlist, 3 saved' }))
		expect(onPress).toHaveBeenCalledTimes(1)
	})

	it('is a link when it leaves the app', async () => {
		await render(<SettingsRow icon={icon} label='Terms' external onPress={jest.fn()} />)
		expect(screen.getByRole('link', { name: 'Terms' })).toBeOnTheScreen()
	})
})

describe('SettingsSection', () => {
	it('titles its rows and offers its action', async () => {
		const onSeeAll = jest.fn()
		await render(
			<SettingsSection
				title='My orders'
				action={{ label: 'See all', accessibilityLabel: 'See all orders', onPress: onSeeAll }}
			>
				<SettingsRow icon={icon} label='Profile' onPress={jest.fn()} />
				{null}
				<SettingsRow icon={icon} label='Security' onPress={jest.fn()} />
			</SettingsSection>,
		)

		expect(screen.getByRole('header', { name: 'My orders' })).toBeOnTheScreen()
		expect(screen.getAllByRole('button', { name: /^(Profile|Security)$/ })).toHaveLength(2)
		await fireEvent.press(screen.getByRole('button', { name: 'See all orders' }))
		expect(onSeeAll).toHaveBeenCalledTimes(1)
	})

	it('renders nothing without rows', async () => {
		await render(<SettingsSection title='Help & legal'>{[null, false]}</SettingsSection>)
		expect(screen.queryByRole('header')).toBeNull()
	})
})
