import { copy } from '@/i18n'
import { supabase } from '@/test-utils/supabaseMock'

import { updateOwnFullName } from '../profileService'

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))

const USER_ID = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f'

const profile = {
	id: USER_ID,
	full_name: 'Ayesha Khan',
	account_type: 'customer',
	avatar_url: null,
	created_at: '2026-12-01T00:00:00Z',
	updated_at: '2026-12-03T00:00:00Z',
}

function mockUpdate(response: { data: unknown; error: unknown }) {
	const chain: Record<'update' | 'eq' | 'select' | 'maybeSingle', jest.Mock> = {
		update: jest.fn(() => chain),
		eq: jest.fn(() => chain),
		select: jest.fn(() => chain),
		maybeSingle: jest.fn(() => Promise.resolve(response)),
	}
	supabase.from.mockReturnValue(chain)
	return chain
}

describe('updateOwnFullName', () => {
	it('updates only the name of the caller’s row and returns the profile', async () => {
		const chain = mockUpdate({ data: profile, error: null })
		await expect(updateOwnFullName(USER_ID, 'Ayesha Khan')).resolves.toEqual(profile)
		expect(supabase.from).toHaveBeenCalledWith('profiles')
		expect(chain.update).toHaveBeenCalledWith({ full_name: 'Ayesha Khan' })
		expect(chain.eq).toHaveBeenCalledWith('id', USER_ID)
		expect(chain.select).toHaveBeenCalledWith(
			'id, full_name, account_type, avatar_url, created_at, updated_at',
		)
	})

	it('reports a row it could not update as not found', async () => {
		mockUpdate({ data: null, error: null })
		await expect(updateOwnFullName(USER_ID, 'Ayesha')).rejects.toMatchObject({
			kind: 'not_found',
			userMessage: copy.errors.notFound,
		})
	})

	it('turns a refusal into a user-safe error', async () => {
		mockUpdate({
			data: null,
			error: { code: '23514', message: 'violates check constraint', details: null, hint: null },
		})
		await expect(updateOwnFullName(USER_ID, 'Ayesha')).rejects.toMatchObject({
			kind: 'database',
			userMessage: copy.errors.generic,
		})
	})
})
