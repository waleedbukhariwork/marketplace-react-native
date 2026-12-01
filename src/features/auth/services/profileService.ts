import { supabase } from '@/lib/supabase/client'
import { unwrap } from '@/lib/supabase/result'

import type { Profile } from '../types'

const PROFILE_COLUMNS = 'id, full_name, account_type, avatar_url, created_at, updated_at'

export async function getOwnProfile(userId: string): Promise<Profile | null> {
	return unwrap(
		await supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).maybeSingle(),
	)
}
