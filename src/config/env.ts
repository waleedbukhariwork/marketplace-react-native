import { z } from 'zod'

// EXPO_PUBLIC_* values are inlined into the bundle and are public. Expo only inlines
// static `process.env.EXPO_PUBLIC_X` access, so reference each variable explicitly.
const envSchema = z.object({
	supabaseUrl: z.url({ error: 'EXPO_PUBLIC_SUPABASE_URL must be a valid URL' }),
	supabasePublishableKey: z
		.string({ error: 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY is required' })
		.min(1, 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY is required'),
})

export type Env = z.infer<typeof envSchema>

function decodeJwtRole(key: string): string | undefined {
	const payload = key.split('.')[1]
	if (!payload) return undefined
	try {
		const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
		const json = atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '='))
		const parsed: unknown = JSON.parse(json)
		return typeof parsed === 'object' && parsed !== null && 'role' in parsed
			? String(parsed.role)
			: undefined
	} catch {
		return undefined
	}
}

/** Secret and service_role keys bypass RLS and must never ship in the app. */
export function assertPublishableKey(key: string): void {
	const isSecretKey = key.startsWith('sb_secret_')
	const isServiceRoleJwt = key.split('.').length === 3 && decodeJwtRole(key) === 'service_role'
	if (isSecretKey || isServiceRoleJwt) {
		throw new Error(
			'A Supabase secret/service_role key was supplied to the mobile app. ' +
				'Use the publishable key only, and rotate the exposed secret key immediately.',
		)
	}
}

export function parseEnv(raw: Record<keyof Env, string | undefined>): Env {
	const result = envSchema.safeParse(raw)
	if (!result.success) {
		const details = result.error.issues.map((issue) => `  - ${issue.message}`).join('\n')
		throw new Error(
			`Invalid app configuration:\n${details}\n` +
				'Copy .env.example to .env.local, fill in your Supabase project values, ' +
				'then restart Expo with `pnpm start --clear`.',
		)
	}
	assertPublishableKey(result.data.supabasePublishableKey)
	return result.data
}

export const env: Env = parseEnv({
	supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
	supabasePublishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
})
