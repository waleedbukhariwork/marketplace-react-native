import type { Href } from 'expo-router'

import { routes } from '@/config/routes'

import type { AuthStatus, Profile } from '../types'
import type { RecoveryPhase } from './recoveryMachine'

/**
 * - `loading`: session or an unfinished reset is still being resolved (splash stays up)
 * - `guest`: signed out; browses the shop, and auth screens open over it
 * - `resolving`: signed in, role not known yet; the shop stays mounted so sign-in never
 *   tears down the screen the buyer was on
 * - `recovery`, `customer`, `vendor`, `account_issue`: as named
 */
export type AppRoute =
	'loading' | 'guest' | 'resolving' | 'recovery' | 'customer' | 'vendor' | 'account_issue'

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
	if (authStatus === 'signed_out' || recovery === 'verifying') return 'guest'
	// Checked before the profile: a recovery session must never reach a role area.
	if (recovery === 'awaiting_password') return 'recovery'
	if (profile.status === 'pending') return 'resolving'
	if (profile.status === 'error' || !profile.data) return 'account_issue'
	return profile.data.account_type === 'vendor' ? 'vendor' : 'customer'
}

/** Routes that may see the shop: guests, buyers, and a sign-in still resolving its role. */
export function canBrowseShop(route: AppRoute): boolean {
	return route === 'guest' || route === 'resolving' || route === 'customer'
}

/** True while no destination is known yet, so nothing may redirect. */
export function isRoutePending(route: AppRoute): route is 'loading' | 'resolving' {
	return route === 'loading' || route === 'resolving'
}

export const APP_ROUTE_HREF = {
	guest: routes.shopHome,
	recovery: routes.newPassword,
	customer: routes.shopHome,
	vendor: routes.vendorHome,
	account_issue: routes.accountIssue,
} as const satisfies Record<Exclude<AppRoute, 'loading' | 'resolving'>, Href>
