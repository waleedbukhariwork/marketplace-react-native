import { act, renderHook } from '@testing-library/react-native'

import { TestProviders } from '@/test-utils/renderWithProviders'
import { emitAuthEvent, fakeSession, resetSupabaseMock } from '@/test-utils/supabaseMock'

import { useOnSignOut } from '../useOnSignOut'

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))
jest.mock('@/lib/supabase/secureSessionStorage', () =>
	jest.requireActual('@/test-utils/secureStorageMock'),
)

beforeEach(() => resetSupabaseMock())

async function renderOnSignOut() {
	const onSignOut = jest.fn()
	await renderHook(() => useOnSignOut(onSignOut), {
		wrapper: ({ children }) => <TestProviders>{children}</TestProviders>,
	})
	return onSignOut
}

describe('useOnSignOut', () => {
	it('does nothing on a launch that starts signed out', async () => {
		const onSignOut = await renderOnSignOut()
		await act(async () => emitAuthEvent('INITIAL_SESSION', null))
		expect(onSignOut).not.toHaveBeenCalled()
	})

	it('does nothing when a session is restored or starts', async () => {
		const onSignOut = await renderOnSignOut()
		await act(async () => emitAuthEvent('INITIAL_SESSION', fakeSession()))
		await act(async () => emitAuthEvent('TOKEN_REFRESHED', fakeSession()))
		expect(onSignOut).not.toHaveBeenCalled()
	})

	it('fires once when a signed-in session ends', async () => {
		const onSignOut = await renderOnSignOut()
		await act(async () => emitAuthEvent('INITIAL_SESSION', fakeSession()))
		await act(async () => emitAuthEvent('SIGNED_OUT', null))
		expect(onSignOut).toHaveBeenCalledTimes(1)
	})
})
