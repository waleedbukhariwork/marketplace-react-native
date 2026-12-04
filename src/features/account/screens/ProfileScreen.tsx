import { Stack } from 'expo-router'
import { StyleSheet } from 'react-native'

import { FormTextField } from '@/components/form'
import { QueryStateView } from '@/components/shared/QueryStateView'
import { Button, Column, FormSkeleton, InlineMessage, Screen, TextField } from '@/components/ui'
import { useOwnProfile } from '@/features/auth/hooks/useOwnProfile'
import { useUpdateProfile } from '@/features/auth/hooks/useUpdateProfile'
import { useAuth } from '@/features/auth/providers/AuthProvider'
import {
	FULL_NAME_MAX_LENGTH,
	profileFormSchema,
	type ProfileFormValues,
} from '@/features/auth/schemas/authSchemas'
import { copy } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { useZodForm } from '@/lib/forms/useZodForm'
import { useSingleFlight } from '@/lib/query/useSingleFlight'
import { spacing } from '@/theme'

const t = copy.profile

export function ProfileScreen() {
	const profile = useOwnProfile()
	return (
		<>
			<Stack.Screen options={{ title: t.title }} />
			<QueryStateView
				query={profile}
				errorTitle={t.loadFailedTitle}
				skeleton={<FormSkeleton fields={2} />}
			>
				{(loaded) => <ProfileForm defaultValues={{ fullName: loaded?.full_name ?? '' }} />}
			</QueryStateView>
		</>
	)
}

function ProfileForm({ defaultValues }: { defaultValues: ProfileFormValues }) {
	const { user } = useAuth()
	const save = useUpdateProfile()
	const runOnce = useSingleFlight()
	const { control, submit, reset } = useZodForm(profileFormSchema, { defaultValues })

	const onSave = submit((values) =>
		runOnce(async () => {
			const profile = await save.mutateAsync(values)
			reset({ fullName: profile.full_name ?? '' })
		}),
	)

	return (
		<Screen
			scroll
			edges={['bottom', 'left', 'right']}
			footer={<Button label={t.save} loading={save.isPending} onPress={onSave} />}
		>
			<Column gap='lg' style={styles.form}>
				<InlineMessage message={getErrorMessage(save.error)} />
				<InlineMessage tone='success' message={save.isSuccess ? t.saved : null} />
				<FormTextField
					control={control}
					name='fullName'
					label={t.fullName}
					autoComplete='name'
					textContentType='name'
					autoCapitalize='words'
					maxLength={FULL_NAME_MAX_LENGTH}
					returnKeyType='done'
					onSubmitEditing={onSave}
					editable={!save.isPending}
				/>
				<TextField label={t.email} hint={t.emailHint} value={user?.email ?? ''} editable={false} />
			</Column>
		</Screen>
	)
}

const styles = StyleSheet.create({
	form: { paddingTop: spacing.lg },
})
