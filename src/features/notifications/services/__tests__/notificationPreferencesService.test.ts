import { copy } from '@/i18n'
import { supabase } from '@/test-utils/supabaseMock'

import {
	getNotificationPreferences,
	setNotificationPreference,
} from '../notificationPreferencesService'

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))

const COLUMNS = 'order_updates, price_drops, offers'

function mockChain(response: { data: unknown; error: unknown }) {
	const chain: Record<'select' | 'upsert' | 'abortSignal' | 'maybeSingle' | 'single', jest.Mock> = {
		select: jest.fn(() => chain),
		upsert: jest.fn(() => chain),
		abortSignal: jest.fn(() => chain),
		maybeSingle: jest.fn(() => Promise.resolve(response)),
		single: jest.fn(() => Promise.resolve(response)),
	}
	supabase.from.mockReturnValue(chain)
	return chain
}

const signal = new AbortController().signal

describe('getNotificationPreferences', () => {
	it('returns the defaults, with offers off, while the customer has no row', async () => {
		const chain = mockChain({ data: null, error: null })
		await expect(getNotificationPreferences(signal)).resolves.toEqual({
			orderUpdates: true,
			priceDrops: true,
			offers: false,
		})
		expect(supabase.from).toHaveBeenCalledWith('notification_preferences')
		expect(chain.select).toHaveBeenCalledWith(COLUMNS)
		expect(chain.abortSignal).toHaveBeenCalledWith(signal)
	})

	it('maps the stored row', async () => {
		mockChain({ data: { order_updates: false, price_drops: true, offers: true }, error: null })
		await expect(getNotificationPreferences(signal)).resolves.toEqual({
			orderUpdates: false,
			priceDrops: true,
			offers: true,
		})
	})
})

describe('setNotificationPreference', () => {
	it('upserts only the changed choice, never the owner, and returns every stored choice', async () => {
		const chain = mockChain({
			data: { order_updates: true, price_drops: false, offers: false },
			error: null,
		})
		await expect(
			setNotificationPreference({ topic: 'priceDrops', enabled: false }),
		).resolves.toEqual({ orderUpdates: true, priceDrops: false, offers: false })
		expect(chain.upsert).toHaveBeenCalledWith({ price_drops: false }, { onConflict: 'user_id' })
		expect(chain.select).toHaveBeenCalledWith(COLUMNS)
	})

	it('turns a refusal into a user-safe error', async () => {
		mockChain({
			data: null,
			error: {
				code: '42501',
				message: 'new row violates row-level security policy',
				details: null,
				hint: null,
			},
		})
		await expect(
			setNotificationPreference({ topic: 'offers', enabled: true }),
		).rejects.toMatchObject({
			userMessage: copy.errors.forbidden,
		})
	})
})
