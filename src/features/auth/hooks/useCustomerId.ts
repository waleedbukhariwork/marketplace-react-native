import { copy } from '@/i18n'
import { AppError } from '@/lib/errors'

import { useAppRoute } from './useAppRoute'
import { useAuth } from '../providers/AuthProvider'

/**
 * The signed-in customer's user id, or null for guests, vendors and while the role resolves.
 * Account-scoped queries key on it, so one account's data never answers for another.
 */
export function useCustomerId(): string | null {
	const route = useAppRoute()
	const { user } = useAuth()
	return route === 'customer' ? (user?.id ?? null) : null
}

/** For an account-only action started without a signed-in customer (the session ended). */
export function noSignedInCustomer(): AppError {
	return new AppError('No signed-in customer', {
		kind: 'authentication',
		userMessage: copy.errors.sessionExpired,
	})
}
