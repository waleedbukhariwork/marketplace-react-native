import { useEmailParam } from './useEmailParam'
import { useAuth } from '../providers/AuthProvider'
import { emailSchema } from '../schemas/authSchemas'

export interface RecoveryEmail {
	email: string | null
	/** Signed in: the reset is for this account only, never another one. */
	locked: boolean
}

/**
 * The account a password reset is for. A signed-in user resets their own password: verifying a
 * code for another email would swap accounts without a sign-out, leaving this one's data behind.
 */
export function useRecoveryEmail(): RecoveryEmail {
	const { user } = useAuth()
	const param = useEmailParam()
	if (!user) return { email: param, locked: false }
	const own = emailSchema.safeParse(user.email)
	return { email: own.success ? own.data : null, locked: true }
}
