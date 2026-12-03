import type { AuthChangeEvent, Session } from '@supabase/supabase-js'

type Listener = (event: AuthChangeEvent, session: Session | null) => void

const listeners = new Set<Listener>()
export const unsubscribe = jest.fn()

/**
 * Test double for `@/lib/supabase/client`. Use in a test file with:
 *   jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))
 */
export const supabase = {
	auth: {
		onAuthStateChange: jest.fn((listener: Listener) => {
			listeners.add(listener)
			return {
				data: {
					subscription: {
						unsubscribe: () => {
							unsubscribe()
							listeners.delete(listener)
						},
					},
				},
			}
		}),
		signInWithPassword: jest.fn(),
		signUp: jest.fn(),
		signOut: jest.fn(),
		verifyOtp: jest.fn(),
		resend: jest.fn(),
		resetPasswordForEmail: jest.fn(),
		updateUser: jest.fn(),
	},
	from: jest.fn(),
	rpc: jest.fn(),
}

export function emitAuthEvent(event: AuthChangeEvent, session: Session | null): void {
	for (const listener of listeners) listener(event, session)
}

export function resetSupabaseMock(): void {
	listeners.clear()
}

export function fakeSession(userId = 'user-1'): Session {
	return {
		access_token: 'access-token',
		refresh_token: 'refresh-token',
		expires_in: 3600,
		expires_at: Math.floor(Date.now() / 1000) + 3600,
		token_type: 'bearer',
		user: {
			id: userId,
			aud: 'authenticated',
			app_metadata: {},
			user_metadata: {},
			created_at: '2026-01-01T00:00:00Z',
		},
	}
}
