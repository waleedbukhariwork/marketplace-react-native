import { router } from 'expo-router'

import { FormEmailField } from '@/components/form'
import { Button, InlineMessage } from '@/components/ui'
import { routes } from '@/config/routes'
import { copy } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { useZodForm } from '@/lib/forms/useZodForm'

import { AuthFormScreen } from '../components/AuthFormScreen'
import { MissingEmailState } from '../components/MissingEmailState'
import { useRequestPasswordReset } from '../hooks/useAuthMutations'
import { useRecoveryEmail, type RecoveryEmail } from '../hooks/useRecoveryEmail'
import { forgotPasswordSchema } from '../schemas/authSchemas'

const t = copy.auth.forgotPassword

export function ForgotPasswordScreen() {
	const recovery = useRecoveryEmail()
	if (recovery.locked && recovery.email === null) {
		return <MissingEmailState actionLabel={t.backToAccount} actionHref={routes.shopAccount} />
	}
	// Remounted when a session appears, so a signed-in user's form always holds their own email.
	return (
		<ForgotPasswordForm key={recovery.locked ? `own:${recovery.email}` : 'any'} {...recovery} />
	)
}

function ForgotPasswordForm({ email: prefilledEmail, locked }: RecoveryEmail) {
	const requestReset = useRequestPasswordReset()
	const { control, submit } = useZodForm(forgotPasswordSchema, {
		defaultValues: { email: prefilledEmail ?? '' },
	})

	const onSubmit = submit((values) =>
		requestReset.mutate(values, {
			onSuccess: () =>
				router.push({ pathname: routes.resetPassword, params: { email: values.email } }),
		}),
	)

	return (
		<AuthFormScreen title={t.title} subtitle={locked ? t.signedInSubtitle : t.subtitle}>
			<InlineMessage message={getErrorMessage(requestReset.error)} />
			<FormEmailField
				control={control}
				name='email'
				returnKeyType='send'
				onSubmitEditing={onSubmit}
				editable={!locked && !requestReset.isPending}
			/>
			<Button label={t.submit} loading={requestReset.isPending} onPress={onSubmit} />
		</AuthFormScreen>
	)
}
