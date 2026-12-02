import type { z } from 'zod'

const mockSchemas: z.ZodType[] = []

jest.mock('@/lib/storage/deviceStore', () => ({
	deviceKeys: { recentlyViewed: 'catalog.recentlyViewed.v1' },
	readDeviceValue: (_key: string, schema: z.ZodType) => {
		mockSchemas.push(schema)
		return null
	},
	writeDeviceValue: () => undefined,
	removeDeviceValue: () => undefined,
}))

const valid = {
	productId: '3f1c2a7e-9b4d-4c8e-a1f2-5d6e7f8a9b0c',
	slug: 'redmi-note-14',
	category: { slug: 'smartphones', name: 'Smartphones' },
}

// The schema the store reads its saved history with when it loads.
function storedSchema(): z.ZodType {
	jest.requireActual('../recentlyViewed')
	const [schema] = mockSchemas
	if (!schema) throw new Error('The store did not read device storage')
	return schema
}

describe('recently viewed storage', () => {
	it('keeps readable entries when one stored entry is no longer valid', () => {
		const longName = { ...valid, category: { slug: 'phones', name: 'x'.repeat(120) } }
		expect(storedSchema().parse([valid, { productId: 'not-a-uuid' }, longName])).toEqual([
			valid,
			longName,
		])
	})
})
