import type { Tables } from '@/lib/supabase/database.types'

export type Profile = Pick<
	Tables<'profiles'>,
	'id' | 'full_name' | 'account_type' | 'avatar_url' | 'created_at' | 'updated_at'
>

export type AuthStatus = 'initializing' | 'signed_out' | 'signed_in'

export type SignUpResult =
	| { status: 'signed_in' }
	// Also returned for an already-registered email, so sign-up can't reveal which emails exist.
	| { status: 'verification_required'; email: string }
