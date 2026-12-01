import { router } from 'expo-router'

import { Button, EmptyState, Screen } from '@/components/ui'
import { routes } from '@/config/routes'
import { copy } from '@/i18n'

export default function NotFoundScreen() {
	return (
		<Screen>
			<EmptyState
				icon={{ ios: 'questionmark.circle', android: 'help', web: 'help' }}
				title={copy.notFound.title}
				description={copy.notFound.description}
				action={<Button label={copy.notFound.action} onPress={() => router.replace(routes.root)} />}
			/>
		</Screen>
	)
}
