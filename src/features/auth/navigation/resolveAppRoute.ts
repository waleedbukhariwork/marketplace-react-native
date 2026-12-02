import type { Href } from 'expo-router'

import { routes } from '@/config/routes'

import type { AuthStatus, Profile } from '../types'
import type { RecoveryPhase } from './recoveryMachine'

export type AppRoute = 'loading' | 'auth' | 'recovery' | 'customer' | 'vendor' | 'account_issue'

export interface AppRouteInput {
	authStatus: AuthStatus
	recovery: RecoveryPhase
	profile: {
		status: 'pending' | 'error' | 'success'
		data: Profile | null | undefined
	}
}

/**
 * The one decision both the route guards and the index redirect use. Because they can
 * never disagree, guard redirects always land on a reachable screen (no loops).
 */
export function resolveAppRoute({ authStatus, recovery, profile }: AppRouteInput): AppRoute {
	if (authStatus === 'initializing' || recovery === 'stale') return 'loading'
	if (authStatus === 'signed_out' || recovery === 'verifying') return 'auth'
	// Checked before the profile: a recovery session must never reach a role area.
	if (recovery === 'awaiting_password') return 'recovery'
	if (profile.status === 'pending') return 'loading'
	if (profile.status === 'error' || !profile.data) return 'account_issue'
	return profile.data.account_type === 'vendor' ? 'vendor' : 'customer'
}

export const APP_ROUTE_HREF = {
	auth: routes.welcome,
	recovery: routes.newPassword,
	customer: routes.customerHome,
	vendor: routes.vendorHome,
	account_issue: routes.accountIssue,
} as const satisfies Record<Exclude<AppRoute, 'loading'>, Href>
