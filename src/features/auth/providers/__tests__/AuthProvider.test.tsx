import { act, renderHook } from '@testing-library/react-native'

import { queryKeys } from '@/lib/query/queryKeys'
import { TestProviders, createTestQueryClient } from '@/test-utils/renderWithProviders'
import {
	emitAuthEvent,
	fakeSession,
	resetSupabaseMock,
	supabase,
	unsubscribe,
} from '@/test-utils/supabaseMock'

import { useAuth } from '../AuthProvider'

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))

beforeEach(() => resetSupabaseMock())

function renderAuth(queryClient = createTestQueryClient()) {
	return renderHook(() => useAuth(), {
		wrapper: ({ children }) => <TestProviders queryClient={queryClient}>{children}</TestProviders>,
	})
}

describe('AuthProvider', () => {
	it('stays initialising until Supabase reports the restored session', async () => {
		const { result } = await renderAuth()
		expect(result.current.status).toBe('initializing')

		const session = fakeSession('restored-user')
		await act(async () => emitAuthEvent('INITIAL_SESSION', session))

		expect(result.current.status).toBe('signed_in')
		expect(result.current.user?.id).toBe('restored-user')
	})

	it('resolves to signed_out when there is no stored session', async () => {
		const { result } = await renderAuth()
		await act(async () => emitAuthEvent('INITIAL_SESSION', null))
		expect(result.current.status).toBe('signed_out')
		expect(result.current.session).toBeNull()
	})

	it('signs out on SIGNED_OUT (e.g. expired refresh token) and clears cached data', async () => {
		const queryClient = createTestQueryClient()
		queryClient.setQueryData(queryKeys.profile.own('user-1'), { id: 'user-1' })
		const { result } = await renderAuth(queryClient)

		await act(async () => emitAuthEvent('INITIAL_SESSION', fakeSession()))
		await act(async () => emitAuthEvent('SIGNED_OUT', null))

		expect(result.current.status).toBe('signed_out')
		expect(queryClient.getQueryData(queryKeys.profile.own('user-1'))).toBeUndefined()
	})

	it('subscribes once and unsubscribes on unmount', async () => {
		const { unmount } = await renderAuth()
		expect(supabase.auth.onAuthStateChange).toHaveBeenCalledTimes(1)
		await unmount()
		expect(unsubscribe).toHaveBeenCalledTimes(1)
	})

	it('flags password recovery while the reset is in flight', async () => {
		let finishUpdate: (value: { data: object; error: null }) => void = () => {}
		supabase.auth.verifyOtp.mockResolvedValue({ data: {}, error: null })
		supabase.auth.updateUser.mockImplementation(
			() => new Promise((resolve) => (finishUpdate = resolve)),
		)
		const { result } = await renderAuth()
		await act(async () => emitAuthEvent('INITIAL_SESSION', null))

		let pending: Promise<void> = Promise.resolve()
		await act(async () => {
			pending = result.current.resetPassword('a@b.co', {
				code: '123456',
				password: 'newpass123',
				confirmPassword: 'newpass123',
			})
		})
		expect(result.current.isRecoveringPassword).toBe(true)

		await act(async () => {
			finishUpdate({ data: {}, error: null })
			await pending
		})
		expect(result.current.isRecoveringPassword).toBe(false)
	})

	it('throws a helpful error when used outside the provider', async () => {
		jest.spyOn(console, 'error').mockImplementation(() => {})
		await expect(renderHook(() => useAuth())).rejects.toThrow(/AuthProvider/)
	})
})
