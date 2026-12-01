import { copy, formatMessage } from '@/i18n'

import { useOwnProfile } from './useOwnProfile'

export function useGreeting(): string {
	const { data: profile } = useOwnProfile()
	const firstName = profile?.full_name?.trim().split(/\s+/)[0]
	return firstName
		? formatMessage(copy.auth.greeting.named, { name: firstName })
		: copy.auth.greeting.fallback
}
