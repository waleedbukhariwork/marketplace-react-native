import type { Tables } from '@/lib/supabase/database.types'

export type Profile = Pick<
	Tables<'profiles'>,
	'id' | 'full_name' | 'account_type' | 'avatar_url' | 'created_at' | 'updated_at'
>

export type AuthStatus = 'initializing' | 'signed_out' | 'signed_in'

export type SignUpResult =
	| { status: 'signed_in' }
	// Also returned for a registered but unverified email: Supabase sends it a fresh code.
	| { status: 'verification_required'; email: string }

/** Why a one-time code was emailed. Each purpose has its own resend cooldown. */
export type CodePurpose = 'signup' | 'recovery'
