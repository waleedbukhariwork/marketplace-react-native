import { router, type Href } from 'expo-router'

import { Button, EmptyState, Screen } from '@/components/ui'
import { copy } from '@/i18n'

export interface MissingEmailStateProps {
	actionLabel: string
	actionHref: Href
}

/** Shown when a code screen is opened without a valid email (e.g. a malformed deep link). */
export function MissingEmailState({ actionLabel, actionHref }: MissingEmailStateProps) {
	return (
		<Screen edges={['bottom', 'left', 'right']}>
			<EmptyState
				icon={{ ios: 'envelope.badge', android: 'mark_email_unread', web: 'mark_email_unread' }}
				title={copy.auth.missingEmail.title}
				description={copy.auth.missingEmail.description}
				action={<Button label={actionLabel} onPress={() => router.replace(actionHref)} />}
			/>
		</Screen>
	)
}
