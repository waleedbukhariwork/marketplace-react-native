import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'

import { copy } from '@/i18n'
import { queryKeys } from '@/lib/query/queryKeys'
import { createTestQueryClient } from '@/test-utils/queryClients'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { emitAuthEvent, fakeSession, supabase } from '@/test-utils/supabaseMock'

import { ProfileScreen } from '../ProfileScreen'

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))
jest.mock('@/lib/supabase/secureSessionStorage', () =>
	jest.requireActual('@/test-utils/secureStorageMock'),
)
jest.mock('expo-router', () => ({ Stack: { Screen: () => null } }))

const t = copy.profile
const USER_ID = 'user-1'

const profile = {
	id: USER_ID,
	full_name: 'Ayesha Khan',
	account_type: 'customer',
	avatar_url: null,
	created_at: '2026-12-01T00:00:00Z',
	updated_at: '2026-12-01T00:00:00Z',
}

// Reads (select → eq → maybeSingle) answer with the stored profile; updates go through `onUpdate`.
function mockProfiles(onUpdate: (values: { full_name: string }) => Promise<unknown>) {
	let pendingUpdate: { full_name: string } | null = null
	const chain: Record<'select' | 'eq' | 'update' | 'maybeSingle', jest.Mock> = {
		select: jest.fn(() => chain),
		eq: jest.fn(() => chain),
		update: jest.fn((values: { full_name: string }) => {
			pendingUpdate = values
			return chain
		}),
		maybeSingle: jest.fn(() => {
			if (!pendingUpdate) return Promise.resolve({ data: profile, error: null })
			const values = pendingUpdate
			pendingUpdate = null
			return onUpdate(values)
		}),
	}
	supabase.from.mockReturnValue(chain)
	return chain
}

async function renderSignedIn() {
	const queryClient = createTestQueryClient()
	await renderWithProviders(<ProfileScreen />, queryClient)
	const session = fakeSession(USER_ID)
	session.user.email = 'ayesha@example.com'
	await act(async () => emitAuthEvent('INITIAL_SESSION', session))
	return queryClient
}

const nameField = () => screen.findByLabelText(t.fullName)
const save = () => fireEvent.press(screen.getByRole('button', { name: t.save }))

describe('ProfileScreen', () => {
	it('shows the name to edit and the email read-only', async () => {
		mockProfiles(() => Promise.resolve({ data: profile, error: null }))
		await renderSignedIn()
		expect(await nameField()).toHaveDisplayValue('Ayesha Khan')
		const email = screen.getByLabelText(t.email)
		expect(email).toHaveDisplayValue('ayesha@example.com')
		expect(email.props.editable).toBe(false)
	})

	it('requires a name and saves nothing', async () => {
		const chain = mockProfiles(() => Promise.resolve({ data: profile, error: null }))
		await renderSignedIn()
		await fireEvent.changeText(await nameField(), '   ')
		await save()
		expect(await screen.findByText(copy.validation.fullNameRequired)).toBeOnTheScreen()
		expect(chain.update).not.toHaveBeenCalled()
	})

	it('saves the trimmed name once and updates the cached profile', async () => {
		let finish: (value: unknown) => void = () => undefined
		const chain = mockProfiles(
			(values) =>
				new Promise((resolve) => {
					finish = () => resolve({ data: { ...profile, ...values }, error: null })
				}),
		)
		const queryClient = await renderSignedIn()
		await fireEvent.changeText(await nameField(), '  Bilal Ahmed ')
		await save()
		await save()
		await waitFor(() => expect(chain.update).toHaveBeenCalledWith({ full_name: 'Bilal Ahmed' }))
		await act(async () => finish(undefined))

		expect(await screen.findByText(t.saved)).toBeOnTheScreen()
		expect(chain.update).toHaveBeenCalledTimes(1)
		expect(queryClient.getQueryData(queryKeys.profile.own(USER_ID))).toMatchObject({
			full_name: 'Bilal Ahmed',
		})
	})

	it('shows a user-safe message when saving fails', async () => {
		mockProfiles(() =>
			Promise.resolve({
				data: null,
				error: { code: '23514', message: 'violates check constraint', details: null, hint: null },
			}),
		)
		await renderSignedIn()
		await fireEvent.changeText(await nameField(), 'Bilal')
		await save()
		expect(await screen.findByRole('alert')).toHaveTextContent(copy.errors.generic)
		expect(screen.queryByText(/check constraint/)).toBeNull()
	})
})
