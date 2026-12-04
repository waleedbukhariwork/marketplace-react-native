import { fireEvent, render, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { hrefs } from '@/config/routes'

import { CategoryTile } from '../CategoryTile'

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }))

it.each(['round', 'card'] as const)('opens the category listing as a link (%s)', async (shape) => {
	await render(
		<CategoryTile category={{ slug: 'phones', name: 'Phones', iconKey: 'phones' }} shape={shape} />,
	)

	await fireEvent.press(screen.getByRole('link', { name: 'Phones' }))

	expect(router.push).toHaveBeenCalledWith(hrefs.category('phones'))
})
