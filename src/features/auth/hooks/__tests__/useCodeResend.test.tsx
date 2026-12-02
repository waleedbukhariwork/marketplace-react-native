import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js'
import { act, renderHook, waitFor } from '@testing-library/react-native'

import { TestProviders } from '@/test-utils/renderWithProviders'
import { supabase } from '@/test-utils/supabaseMock'

import { clearCodeCooldowns } from '../codeCooldowns'
import { useCodeResend } from '../useCodeResend'

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))
jest.mock('@/lib/supabase/secureSessionStorage', () =>
	jest.requireActual('@/test-utils/secureStorageMock'),
)

beforeEach(() => clearCodeCooldowns())

function renderResend(purpose: 'signup' | 'recovery', email = 'a@b.co') {
	return renderHook(() => useCodeResend(purpose, email), { wrapper: TestProviders })
}

describe('useCodeResend', () => {
	it('sends one request for two taps in the same frame', async () => {
		supabase.auth.resend.mockResolvedValue({ data: {}, error: null })
		const { result } = await renderResend('signup')
		await act(async () => {
			result.current.resend()
			result.current.resend()
		})
		expect(supabase.auth.resend).toHaveBeenCalledTimes(1)
	})

	it('resends a recovery code through the reset endpoint', async () => {
		supabase.auth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null })
		const { result } = await renderResend('recovery')
		await act(async () => result.current.resend())
		expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith('a@b.co')
		expect(result.current.secondsLeft).toBe(60)
		expect(result.current.canResend).toBe(false)
	})

	it('backs off for five minutes on a server rate limit', async () => {
		supabase.auth.resend.mockResolvedValue({
			data: {},
			error: new AuthApiError('Too many requests', 429, 'over_request_rate_limit'),
		})
		const { result } = await renderResend('signup')
		await act(async () => result.current.resend())
		await waitFor(() => expect(result.current.secondsLeft).toBe(300))
	})

	it('allows an immediate retry after a network failure', async () => {
		supabase.auth.resend.mockResolvedValue({
			data: {},
			error: new AuthRetryableFetchError('Failed to fetch', 0),
		})
		const { result } = await renderResend('signup')
		await act(async () => result.current.resend())
		await waitFor(() => expect(result.current.error).toBeTruthy())
		expect(result.current.secondsLeft).toBe(0)
		expect(result.current.canResend).toBe(true)
	})

	it('keeps cooldowns separate per email and purpose', async () => {
		supabase.auth.resend.mockResolvedValue({ data: {}, error: null })
		const first = await renderResend('signup', 'a@b.co')
		await act(async () => first.result.current.resend())

		const otherEmail = await renderResend('signup', 'c@d.co')
		const otherPurpose = await renderResend('recovery', 'a@b.co')
		expect(otherEmail.result.current.secondsLeft).toBe(0)
		expect(otherPurpose.result.current.secondsLeft).toBe(0)
	})
})
