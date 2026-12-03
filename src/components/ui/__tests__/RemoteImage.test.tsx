import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'

import { RemoteImage } from '../RemoteImage'

const front = [{ uri: 'https://example.com/front.jpg', width: 800, height: 800 }]
const back = [{ uri: 'https://example.com/back.jpg', width: 800, height: 800 }]
const shimmer = () => screen.queryByTestId('shimmer', { includeHiddenElements: true })
const image = () => screen.getByLabelText('Phone')

it('shimmers until the photo is shown', async () => {
	await render(<RemoteImage sources={front} alt='Phone' />)
	expect(shimmer()).toBeOnTheScreen()

	await fireEvent(image(), 'display')
	expect(shimmer()).toBeNull()
})

it('shows a photo icon instead of shimmering forever when the photo fails', async () => {
	await render(<RemoteImage sources={front} alt='Phone' />)

	await fireEvent(image(), 'error', { nativeEvent: { error: 'network' } })

	expect(shimmer()).toBeNull()
	expect(screen.getByRole('image', { name: 'Phone' })).toBeOnTheScreen()
})

it('shimmers again when a reused cell shows another photo', async () => {
	const view = await render(<RemoteImage sources={front} alt='Phone' />)
	await fireEvent(image(), 'display')

	await view.rerender(<RemoteImage sources={back} alt='Phone' />)

	expect(shimmer()).toBeOnTheScreen()
})

it('stays still when the buyer asks for reduced motion', async () => {
	jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true)
	await render(<RemoteImage sources={front} alt='Phone' />)
	await act(async () => {})

	expect(shimmer()).toBeNull()
})
