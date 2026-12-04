import { fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { hrefs } from '@/config/routes'
import { listCategories } from '@/features/catalog/services/catalogService'
import type { Category } from '@/features/catalog/types'
import { copy, formatMessage } from '@/i18n'
import { renderWithQueryClient } from '@/test-utils/renderWithQueryClient'

import { CategoriesScreen } from '../CategoriesScreen'

jest.mock('expo-router', () => ({
	Stack: { Screen: () => null },
	router: { push: jest.fn() },
}))
jest.mock('@/features/catalog/services/catalogService', () => ({ listCategories: jest.fn() }))

const t = copy.catalog.categories

const root = (id: string, slug: string, name: string): Category => ({
	id,
	parentId: null,
	slug,
	name,
	iconKey: slug,
	depth: 0,
	children: [],
})

beforeEach(() => {
	jest
		.mocked(listCategories)
		.mockResolvedValue([
			root('1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d', 'phones', 'Phones'),
			root('2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e', 'laptops', 'Laptops'),
		])
})

describe('CategoriesScreen', () => {
	it('opens another category in a new pane, starting from its top', async () => {
		await renderWithQueryClient(<CategoriesScreen />)
		const phonesPane = await screen.findByTestId('category-children')

		await fireEvent.press(screen.getByRole('tab', { name: 'Laptops' }))

		expect(screen.getByRole('tab', { name: 'Laptops', selected: true })).toBeOnTheScreen()
		expect(screen.getByTestId('category-children')).not.toBe(phonesPane)
		await fireEvent.press(
			screen.getByRole('button', { name: formatMessage(t.shopAll, { name: 'Laptops' }) }),
		)
		expect(router.push).toHaveBeenCalledWith(hrefs.category('laptops'))
	})
})
