import { Stack } from 'expo-router'
import { useState } from 'react'
import { Linking, StyleSheet } from 'react-native'

import { QueryStateView } from '@/components/shared/QueryStateView'
import {
	AppText,
	Button,
	Column,
	InlineMessage,
	RowSkeletons,
	Screen,
	SwitchRow,
} from '@/components/ui'
import { copy } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { spacing } from '@/theme'

import {
	useNotificationPreferences,
	useSetNotificationPreference,
} from '../hooks/useNotificationPreferences'
import { NOTIFICATION_TOPICS } from '../schemas/notificationSchemas'
import type { NotificationPreferences } from '../types'

const t = copy.notifications

export function NotificationsScreen() {
	const preferences = useNotificationPreferences()
	return (
		<>
			<Stack.Screen options={{ title: t.title }} />
			<QueryStateView
				query={preferences}
				errorTitle={t.loadFailedTitle}
				skeleton={<RowSkeletons count={3} />}
			>
				{(loaded) => <NotificationSettings preferences={loaded} />}
			</QueryStateView>
		</>
	)
}

function NotificationSettings({ preferences }: { preferences: NotificationPreferences }) {
	const { setPreference } = useSetNotificationPreference()
	const [saveError, setSaveError] = useState<unknown>(null)
	const [settingsFailed, setSettingsFailed] = useState(false)

	const openPhoneSettings = () => {
		setSettingsFailed(false)
		Linking.openSettings().catch(() => setSettingsFailed(true))
	}

	return (
		<Screen scroll edges={['bottom', 'left', 'right']}>
			<Column gap='xxl' style={styles.content}>
				<Column gap='lg'>
					<AppText variant='callout' color='textSecondary'>
						{t.notSentYet}
					</AppText>
					<InlineMessage message={getErrorMessage(saveError)} />
					<Column gap='md'>
						{NOTIFICATION_TOPICS.map((topic) => (
							<SwitchRow
								key={topic}
								label={t.topics[topic].label}
								description={t.topics[topic].description}
								value={preferences[topic]}
								onValueChange={(enabled) => {
									setSaveError(null)
									setPreference({ topic, enabled }).catch(setSaveError)
								}}
							/>
						))}
					</Column>
					<AppText variant='callout' color='textSecondary'>
						{t.ordersAlwaysShown}
					</AppText>
				</Column>
				<Column gap='md'>
					<AppText variant='headline' accessibilityRole='header'>
						{t.phoneSettings.title}
					</AppText>
					<AppText variant='callout' color='textSecondary'>
						{t.phoneSettings.description}
					</AppText>
					<InlineMessage message={settingsFailed ? t.phoneSettings.failed : null} />
					<Button label={t.phoneSettings.action} variant='secondary' onPress={openPhoneSettings} />
				</Column>
			</Column>
		</Screen>
	)
}

const styles = StyleSheet.create({
	content: { paddingTop: spacing.lg },
})
