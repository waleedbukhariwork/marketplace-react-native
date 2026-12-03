import { fireEvent, render, screen } from '@testing-library/react-native'

import { emptyFilters } from '@/features/catalog/schemas/catalogSchemas'
import { copy, formatMessage } from '@/i18n'

import type { AppliedFilter } from '../filterLabels'
import { ListingToolbar } from '../ListingToolbar'

const f = copy.catalog.filters
const filters = { ...emptyFilters('smartphones', 'redmi'), sort: 'popular' as const }
const chip = (key: string): AppliedFilter => ({ key, label: key, without: () => filters })
const onOpenFilters = jest.fn()

async function renderToolbar(scopeChips: AppliedFilter[], filterChips: AppliedFilter[]) {
	await render(
		<ListingToolbar
			filters={filters}
			scopeChips={scopeChips}
			filterChips={filterChips}
			productCount={12}
			onOpenFilters={onOpenFilters}
			onChange={jest.fn()}
			onClearAll={jest.fn()}
		/>,
	)
}

describe('ListingToolbar', () => {
	it('has one sort-and-filter button that says how the list is sorted', async () => {
		await renderToolbar([], [])

		const button = screen.getByRole('button', { name: f.open })
		expect(button.props.accessibilityHint).toBe(formatMessage(f.openHint, { sort: 'Best selling' }))
		expect(screen.getAllByRole('button')).toHaveLength(1)
		await fireEvent.press(button)
		expect(onOpenFilters).toHaveBeenCalledTimes(1)
	})

	it('shows a search scope as a removable chip without counting it as a filter', async () => {
		await renderToolbar([chip('In Smartphones')], [])
		expect(screen.getByRole('button', { name: f.open })).toBeOnTheScreen()
		expect(screen.getByText('In Smartphones')).toBeOnTheScreen()
	})

	it('counts only applied filters and keeps the product count in view', async () => {
		await renderToolbar([chip('In Smartphones')], [chip('Samsung')])

		const button = screen.getByRole('button', { name: formatMessage(f.openCount, { count: 1 }) })
		expect(button.props.accessibilityHint).toBe(
			formatMessage(f.openHintOne, { sort: 'Best selling' }),
		)
		expect(screen.getByText('12 products')).toBeOnTheScreen()
	})
})
