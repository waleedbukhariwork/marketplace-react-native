import { render, screen } from '@testing-library/react-native'

import { copy } from '@/i18n'

import { BrandMark } from '../BrandMark'

describe('BrandMark', () => {
	it('is announced as the app name by default', async () => {
		await render(<BrandMark />)
		expect(screen.getByRole('image', { name: copy.app.name })).toBeOnTheScreen()
	})

	it('is hidden from screen readers when decorative', async () => {
		await render(<BrandMark decorative />)
		expect(screen.queryByRole('image')).toBeNull()
		expect(screen.getByTestId('brand-mark', { includeHiddenElements: true })).toHaveProp(
			'importantForAccessibility',
			'no-hide-descendants',
		)
	})
})
