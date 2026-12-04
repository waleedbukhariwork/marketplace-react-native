import type { AddressInput } from '@/features/addresses/types'
import { copy } from '@/i18n'
import { supabase } from '@/test-utils/supabaseMock'

import { createAddress, updateAddress } from '../addressService'

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))

const CITY_ID = '3b0f6d2a-8c4e-4f1a-9e2d-5a6b7c8d9e0f'
const ADDRESS_ID = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d'

const input: AddressInput = {
	label: 'home',
	recipientName: 'Ayesha Khan',
	phoneE164: '+923001234567',
	cityId: CITY_ID,
	area: 'DHA Phase 5',
	street: 'House 12, Street 4',
	landmark: null,
	postalCode: null,
	isDefault: true,
}

const row = {
	id: ADDRESS_ID,
	label: 'home',
	recipient_name: 'Ayesha Khan',
	phone_e164: '+923001234567',
	area: 'DHA Phase 5',
	street: 'House 12, Street 4',
	landmark: null,
	postal_code: null,
	is_default: true,
	city: { id: CITY_ID, name: 'Lahore', province: 'Punjab' },
}

const rlsRefusal = {
	code: '42501',
	message: 'new row violates row-level security policy for table "addresses"',
	details: null,
	hint: null,
}

// insert/update → (eq) → select → single, resolving to `response`.
function mockWrite(response: { data: unknown; error: unknown }) {
	const chain = {
		insert: () => chain,
		update: () => chain,
		eq: () => chain,
		select: () => chain,
		single: () => Promise.resolve(response),
	}
	supabase.from.mockReturnValue(chain)
}

describe('addressService', () => {
	it('returns the saved address', async () => {
		mockWrite({ data: row, error: null })
		await expect(createAddress(input)).resolves.toMatchObject({
			id: ADDRESS_ID,
			city: { name: 'Lahore' },
		})
	})

	it.each([
		['create', () => createAddress(input)],
		['update', () => updateAddress(ADDRESS_ID, input)],
	])('explains a withdrawn city instead of a permission error (%s)', async (_, save) => {
		mockWrite({ data: null, error: rlsRefusal })
		await expect(save()).rejects.toMatchObject({
			kind: 'validation',
			userMessage: copy.errors.cityNotServed,
		})
	})

	it('keeps a missing grant a permission error', async () => {
		mockWrite({
			data: null,
			error: {
				code: '42501',
				message: 'permission denied for table addresses',
				details: null,
				hint: null,
			},
		})
		await expect(createAddress(input)).rejects.toMatchObject({
			kind: 'authorization',
			userMessage: copy.errors.forbidden,
		})
	})
})
