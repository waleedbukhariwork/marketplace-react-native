import { useLocalSearchParams } from 'expo-router'

import { emailSchema } from '../schemas/authSchemas'

/** Route params are user-controllable input: validate before use. */
export function useEmailParam(): string | null {
	const { email } = useLocalSearchParams<{ email?: string }>()
	const parsed = emailSchema.safeParse(email)
	return parsed.success ? parsed.data : null
}
