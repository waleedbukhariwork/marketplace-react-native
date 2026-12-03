import { buildCategoryTree } from '../catalogService'

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))

const row = (id: string, parentId: string | null, depth: number) => ({
	id,
	parent_id: parentId,
	slug: id,
	name: id,
	icon_key: 'generic',
	depth,
})

describe('buildCategoryTree', () => {
	it('nests children under their parents in the order received', () => {
		const tree = buildCategoryTree([
			row('mobiles', null, 0),
			row('laptops', null, 0),
			row('phones', 'mobiles', 1),
			row('tablets', 'mobiles', 1),
			row('android', 'phones', 2),
		])

		expect(tree.map((root) => root.slug)).toEqual(['mobiles', 'laptops'])
		expect(tree[0]?.children.map((child) => child.slug)).toEqual(['phones', 'tablets'])
		expect(tree[0]?.children[0]?.children.map((child) => child.slug)).toEqual(['android'])
		expect(tree[1]?.children).toEqual([])
	})

	it('hides a category whose parent is hidden, with its whole branch', () => {
		const tree = buildCategoryTree([
			row('mobiles', null, 0),
			row('phones', 'hidden-parent', 1),
			row('android', 'phones', 2),
		])

		expect(tree).toHaveLength(1)
		expect(tree[0]?.children).toEqual([])
	})
})
