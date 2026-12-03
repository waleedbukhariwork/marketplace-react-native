import { Stack, router } from 'expo-router'
import { useWatch } from 'react-hook-form'
import { Alert, StyleSheet } from 'react-native'

import { FormPasswordField } from '@/components/form'
import { AppText, Button, Column, InlineMessage, Screen } from '@/components/ui'
import { routes } from '@/config/routes'
import { PasswordRequirements } from '@/features/auth/components/PasswordRequirements'
import { useChangePassword, useSignOutOtherSessions } from '@/features/auth/hooks/useAuthMutations'
import { changePasswordFormSchema } from '@/features/auth/schemas/authSchemas'
import { copy } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { useZodForm } from '@/lib/forms/useZodForm'
import { useSingleFlight } from '@/lib/query/useSingleFlight'
import { spacing } from '@/theme'

const t = copy.security

const EMPTY_FORM = { currentPassword: '', password: '', confirmPassword: '' }

export function SecurityScreen() {
	const change = useChangePassword()
	const signOutOthers = useSignOutOtherSessions()
	const runOnce = useSingleFlight()
	const busy = change.isPending || signOutOthers.isPending

	const { control, submit, reset, setFocus } = useZodForm(changePasswordFormSchema, {
		defaultValues: EMPTY_FORM,
	})
	const password = useWatch({ control, name: 'password' })

	const onChange = submit((values) =>
		runOnce(async () => {
			await change.mutateAsync(values)
			reset(EMPTY_FORM)
		}),
	)

	const confirmSignOutOthers = () =>
		Alert.alert(t.otherDevices.confirm.title, t.otherDevices.confirm.message, [
			{ text: t.otherDevices.confirm.cancel, style: 'cancel' },
			{
				text: t.otherDevices.confirm.confirm,
				style: 'destructive',
				onPress: () => runOnce(() => signOutOthers.mutateAsync()),
			},
		])

	const changed = change.data
		? change.data.otherSessionsEnded
			? t.changePassword.changed
			: t.changePassword.changedOthersKept
		: null

	return (
		<Screen scroll edges={['bottom', 'left', 'right']}>
			<Stack.Screen options={{ title: t.title }} />
			<Column gap='xxl' style={styles.content}>
				<Column gap='lg'>
					<AppText variant='headline' accessibilityRole='header'>
						{t.changePassword.title}
					</AppText>
					<InlineMessage message={getErrorMessage(change.error)} />
					<InlineMessage tone='success' message={changed} />
					<FormPasswordField
						control={control}
						name='currentPassword'
						label={t.changePassword.currentPassword}
						purpose='current'
						returnKeyType='next'
						submitBehavior='submit'
						onSubmitEditing={() => setFocus('password')}
						editable={!busy}
					/>
					<FormPasswordField
						control={control}
						name='password'
						label={t.changePassword.newPassword}
						purpose='new'
						returnKeyType='next'
						submitBehavior='submit'
						onSubmitEditing={() => setFocus('confirmPassword')}
						editable={!busy}
					/>
					<PasswordRequirements password={password} />
					<FormPasswordField
						control={control}
						name='confirmPassword'
						label={t.changePassword.confirmPassword}
						purpose='new'
						returnKeyType='go'
						onSubmitEditing={onChange}
						editable={!busy}
					/>
					<Button
						label={t.changePassword.submit}
						loading={change.isPending}
						disabled={busy}
						onPress={onChange}
					/>
					{/* The reset flow sends a code to this account's email only (useRecoveryEmail). */}
					<Button
						label={t.changePassword.forgotPassword}
						variant='ghost'
						disabled={busy}
						onPress={() => router.push(routes.forgotPassword)}
					/>
				</Column>
				<Column gap='md'>
					<AppText variant='headline' accessibilityRole='header'>
						{t.otherDevices.title}
					</AppText>
					<AppText variant='callout' color='textSecondary'>
						{t.otherDevices.description}
					</AppText>
					<InlineMessage message={getErrorMessage(signOutOthers.error)} />
					<InlineMessage
						tone='success'
						message={signOutOthers.isSuccess ? t.otherDevices.done : null}
					/>
					<Button
						label={t.otherDevices.action}
						variant='secondary'
						loading={signOutOthers.isPending}
						disabled={busy}
						onPress={confirmSignOutOthers}
					/>
				</Column>
				<Column gap='md'>
					<AppText variant='headline' accessibilityRole='header'>
						{t.deleteAccount.title}
					</AppText>
					<AppText variant='callout' color='textSecondary'>
						{t.deleteAccount.description}
					</AppText>
					<Button
						label={t.deleteAccount.action}
						variant='danger'
						disabled={busy}
						onPress={() => router.push(routes.shopDeleteAccount)}
					/>
				</Column>
			</Column>
		</Screen>
	)
}

const styles = StyleSheet.create({
	content: { paddingTop: spacing.lg },
})
