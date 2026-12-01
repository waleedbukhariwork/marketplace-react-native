import { StyleSheet } from 'react-native'

import { Column, EmptyState, ErrorState, Screen } from '@/components/ui'
import { copy } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'

import { SignOutButton } from '../components/SignOutButton'
import { useOwnProfile } from '../hooks/useOwnProfile'

const t = copy.auth.accountIssue

// Signed in, but the profile failed to load or doesn't exist yet.
export function AccountIssueScreen() {
	const profile = useOwnProfile()
	const retry = () => void profile.refetch()

	return (
		<Screen footer={<SignOutButton />}>
			<Column style={styles.content}>
				{profile.isError ? (
					<ErrorState
						title={t.loadFailedTitle}
						message={getErrorMessage(profile.error) ?? ''}
						onRetry={retry}
						isRetrying={profile.isFetching}
					/>
				) : (
					<EmptyState
						icon={{
							ios: 'person.crop.circle.badge.exclamationmark',
							android: 'person_alert',
							web: 'person_alert',
						}}
						title={t.settingUpTitle}
						description={t.settingUpDescription}
					/>
				)}
			</Column>
		</Screen>
	)
}

const styles = StyleSheet.create({
	content: { flex: 1, justifyContent: 'center' },
})
