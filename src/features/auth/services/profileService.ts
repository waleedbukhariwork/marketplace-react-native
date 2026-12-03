import { copy } from '@/i18n'
import { AppError } from '@/lib/errors'
import { supabase } from '@/lib/supabase/client'
import { unwrap } from '@/lib/supabase/result'

import type { Profile } from '../types'

const PROFILE_COLUMNS = 'id, full_name, account_type, avatar_url, created_at, updated_at'

export async function getOwnProfile(userId: string): Promise<Profile | null> {
	return unwrap(
		await supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).maybeSingle(),
	)
}

/** RLS and the column grant limit this to the caller's own row and name. */
export async function updateOwnFullName(userId: string, fullName: string): Promise<Profile> {
	const profile = unwrap(
		await supabase
			.from('profiles')
			.update({ full_name: fullName })
			.eq('id', userId)
			.select(PROFILE_COLUMNS)
			.maybeSingle(),
	)
	// No row matched: not the caller's (RLS) or gone.
	if (!profile) {
		throw new AppError('Profile not found', {
			kind: 'not_found',
			userMessage: copy.errors.notFound,
		})
	}
	return profile
}
