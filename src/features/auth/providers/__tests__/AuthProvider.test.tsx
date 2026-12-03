import { AuthApiError } from '@supabase/supabase-js'
import { act, renderHook, waitFor } from '@testing-library/react-native'

import { queryKeys } from '@/lib/query/queryKeys'
import { createTestQueryClient } from '@/test-utils/queryClients'
import { TestProviders } from '@/test-utils/renderWithProviders'
import {
	readSecureStorage,
	resetSecureStorage,
	secureSessionStorage,
} from '@/test-utils/secureStorageMock'
import {
	emitAuthEvent,
	fakeSession,
	resetSupabaseMock,
	supabase,
	unsubscribe,
} from '@/test-utils/supabaseMock'

import { useAuth } from '../AuthProvider'

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))
jest.mock('@/lib/supabase/secureSessionStorage', () =>
	jest.requireActual('@/test-utils/secureStorageMock'),
)

const MARKER = 'electra.auth.recovery-pending'

beforeEach(() => {
	resetSupabaseMock()
	resetSecureStorage()
})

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

	it('waits for the recovery marker before reporting a restored session', async () => {
		let resolveMarker: (value: string | null) => void = () => {}
		secureSessionStorage.getItem.mockImplementationOnce(
			() => new Promise((resolve) => (resolveMarker = resolve)),
		)
		const { result } = await renderAuth()
		await act(async () => emitAuthEvent('INITIAL_SESSION', fakeSession()))
		expect(result.current.status).toBe('initializing')

		await act(async () => resolveMarker(null))
		expect(result.current.status).toBe('signed_in')
		expect(result.current.recovery).toBe('idle')
	})

	describe('password recovery', () => {
		async function renderSignedOut() {
			const rendered = await renderAuth()
			await act(async () => emitAuthEvent('INITIAL_SESSION', null))
			return rendered
		}

		async function renderInRecovery() {
			supabase.auth.verifyOtp.mockImplementation(async () => {
				emitAuthEvent('PASSWORD_RECOVERY', fakeSession())
				return { data: {}, error: null }
			})
			const rendered = await renderSignedOut()
			await act(() => rendered.result.current.verifyRecoveryCode('a@b.co', '123456'))
			return rendered
		}

		it('is verifying while the code is checked, then confined with the session', async () => {
			let finishVerify: () => void = () => {}
			supabase.auth.verifyOtp.mockImplementation(
				() =>
					new Promise((resolve) => {
						finishVerify = () => {
							emitAuthEvent('PASSWORD_RECOVERY', fakeSession())
							resolve({ data: {}, error: null })
						}
					}),
			)
			const { result } = await renderSignedOut()
			let pending: Promise<void> = Promise.resolve()
			await act(async () => {
				pending = result.current.verifyRecoveryCode('a@b.co', '123456')
			})
			expect(result.current.recovery).toBe('verifying')

			await act(async () => {
				finishVerify()
				await pending
			})
			expect(result.current.status).toBe('signed_in')
			expect(result.current.recovery).toBe('awaiting_password')
			expect(readSecureStorage(MARKER)).toBe('true')
		})

		it('returns to idle when the code is rejected', async () => {
			supabase.auth.verifyOtp.mockResolvedValue({
				data: {},
				error: new AuthApiError('Token has expired or is invalid', 403, 'otp_expired'),
			})
			const { result } = await renderSignedOut()
			await act(async () => {
				await expect(result.current.verifyRecoveryCode('a@b.co', '000000')).rejects.toThrow()
			})
			expect(result.current.recovery).toBe('idle')
			expect(result.current.status).toBe('signed_out')
		})

		it('ends recovery once the new password is saved', async () => {
			supabase.auth.updateUser.mockResolvedValue({ data: {}, error: null })
			supabase.auth.signOut.mockResolvedValue({ error: null })
			const { result } = await renderInRecovery()
			await act(() => result.current.updatePassword('newpass123'))
			expect(result.current.recovery).toBe('idle')
			expect(result.current.status).toBe('signed_in')
			expect(readSecureStorage(MARKER)).toBeNull()
		})

		it('stays in recovery after a fixable update error', async () => {
			supabase.auth.updateUser.mockResolvedValue({
				data: {},
				error: new AuthApiError('Same password', 422, 'same_password'),
			})
			const { result } = await renderInRecovery()
			await act(async () => {
				await expect(result.current.updatePassword('oldpass123')).rejects.toMatchObject({
					code: 'same_password',
				})
			})
			expect(result.current.recovery).toBe('awaiting_password')
			expect(supabase.auth.signOut).not.toHaveBeenCalled()
		})

		it('discards the recovery session when the server no longer accepts it', async () => {
			supabase.auth.updateUser.mockResolvedValue({
				data: {},
				error: new AuthApiError('Session not found', 403, 'session_not_found'),
			})
			supabase.auth.signOut.mockImplementation(async () => {
				emitAuthEvent('SIGNED_OUT', null)
				return { error: null }
			})
			const { result } = await renderInRecovery()
			await act(async () => {
				await expect(result.current.updatePassword('newpass123')).rejects.toThrow()
			})
			expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
			expect(result.current.recovery).toBe('idle')
			expect(result.current.status).toBe('signed_out')
			expect(readSecureStorage(MARKER)).toBeNull()
		})

		it('cancelling signs out and ends recovery', async () => {
			supabase.auth.signOut.mockImplementation(async () => {
				emitAuthEvent('SIGNED_OUT', null)
				return { error: null }
			})
			const { result } = await renderInRecovery()
			await act(() => result.current.cancelRecovery())
			expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
			expect(result.current.status).toBe('signed_out')
			expect(result.current.recovery).toBe('idle')
		})

		it('signs out a recovery session left unfinished by an earlier run', async () => {
			resetSecureStorage({ [MARKER]: 'true' })
			supabase.auth.signOut.mockImplementation(async () => {
				emitAuthEvent('SIGNED_OUT', null)
				return { error: null }
			})
			const { result } = await renderAuth()
			await act(async () => emitAuthEvent('INITIAL_SESSION', fakeSession()))

			expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
			expect(result.current.status).toBe('signed_out')
			expect(result.current.recovery).toBe('idle')
			expect(readSecureStorage(MARKER)).toBeNull()
		})

		it('never reports a restored recovery session as an ordinary sign-in', async () => {
			resetSecureStorage({ [MARKER]: 'true' })
			supabase.auth.signOut.mockReturnValue(new Promise(() => {}))
			const { result } = await renderAuth()
			await act(async () => emitAuthEvent('INITIAL_SESSION', fakeSession()))
			expect(result.current.recovery).toBe('stale')
		})

		it('clears a leftover marker when there is no session', async () => {
			resetSecureStorage({ [MARKER]: 'true' })
			await renderSignedOut()
			await waitFor(() => expect(readSecureStorage(MARKER)).toBeNull())
			expect(supabase.auth.signOut).not.toHaveBeenCalled()
		})

		it('clears a marker left behind when a recovery session is revoked by the server', async () => {
			supabase.auth.verifyOtp.mockImplementation(async () => {
				emitAuthEvent('PASSWORD_RECOVERY', fakeSession())
				return { data: {}, error: null }
			})
			const { result } = await renderSignedOut()
			await act(() => result.current.verifyRecoveryCode('a@b.co', '123456'))
			expect(readSecureStorage(MARKER)).toBe('true')

			await act(async () => emitAuthEvent('SIGNED_OUT', null))
			expect(result.current.recovery).toBe('idle')
			await waitFor(() => expect(readSecureStorage(MARKER)).toBeNull())
		})

		it('treats an unreadable marker as an unfinished recovery', async () => {
			secureSessionStorage.getItem.mockRejectedValueOnce(new Error('keychain locked'))
			supabase.auth.signOut.mockReturnValue(new Promise(() => {}))
			const { result } = await renderAuth()
			await act(async () => emitAuthEvent('INITIAL_SESSION', fakeSession()))
			expect(result.current.recovery).toBe('stale')
		})
	})

	it('throws a helpful error when used outside the provider', async () => {
		jest.spyOn(console, 'error').mockImplementation(() => {})
		await expect(renderHook(() => useAuth())).rejects.toThrow(/AuthProvider/)
	})
})
