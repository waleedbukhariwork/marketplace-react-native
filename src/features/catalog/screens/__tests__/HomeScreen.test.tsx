import { fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { routes } from '@/config/routes'
import { getHomeFeed, listCategories } from '@/features/catalog/services/catalogService'
import { copy } from '@/i18n'
import { renderWithQueryClient } from '@/test-utils/renderWithQueryClient'

import { HomeScreen } from '../HomeScreen'

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }))
jest.mock('@/features/account/components/HomeAccountBar', () => ({ HomeAccountBar: () => null }))
jest.mock('@/features/catalog/services/catalogService', () => ({
	getHomeFeed: jest.fn(),
	getProductCards: jest.fn(),
	listCategories: jest.fn(),
}))

const t = copy.catalog.home

beforeEach(() => {
	jest.mocked(getHomeFeed).mockResolvedValue({ deals: [], popular: [], newArrivals: [] })
	jest.mocked(listCategories).mockResolvedValue([
		{
			id: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
			parentId: null,
			slug: 'phones',
			name: 'Phones',
			iconKey: 'phones',
			depth: 0,
			children: [],
		},
	])
})

describe('HomeScreen', () => {
	it('heads the category rail with a See all action that opens every category', async () => {
		await renderWithQueryClient(<HomeScreen />)

		expect(await screen.findByRole('header', { name: t.shopByCategory })).toBeOnTheScreen()
		expect(screen.getByText(t.seeAllCategories)).toBeOnTheScreen()
		await fireEvent.press(screen.getByRole('button', { name: t.seeAllCategoriesLabel }))

		expect(router.push).toHaveBeenCalledWith(routes.shopCategories)
	})
})
