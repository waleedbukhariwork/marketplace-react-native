import { render, screen } from '@testing-library/react-native'

import { emptyFilters } from '@/features/catalog/schemas/catalogSchemas'
import { copy, formatMessage } from '@/i18n'

import type { AppliedFilter } from '../filterLabels'
import { ListingToolbar } from '../ListingToolbar'

const f = copy.catalog.filters
const filters = emptyFilters('smartphones', 'redmi')
const chip = (key: string): AppliedFilter => ({ key, label: key, without: () => filters })

async function renderToolbar(scopeChips: AppliedFilter[], filterChips: AppliedFilter[]) {
	await render(
		<ListingToolbar
			filters={filters}
			scopeChips={scopeChips}
			filterChips={filterChips}
			productCount={12}
			onOpenFilters={jest.fn()}
			onChange={jest.fn()}
			onClearAll={jest.fn()}
		/>,
	)
}

describe('ListingToolbar', () => {
	it('shows a search scope as a removable chip without counting it as a filter', async () => {
		await renderToolbar([chip('In Smartphones')], [])
		expect(screen.getByText(f.open)).toBeTruthy()
		expect(screen.getByText('In Smartphones')).toBeTruthy()
	})

	it('counts only applied filters', async () => {
		await renderToolbar([chip('In Smartphones')], [chip('Samsung')])
		expect(screen.getByText(formatMessage(f.openCount, { count: 1 }))).toBeTruthy()
	})
})
