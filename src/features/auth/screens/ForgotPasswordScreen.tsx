import { router } from 'expo-router'

import { FormEmailField } from '@/components/form'
import { Button, InlineMessage } from '@/components/ui'
import { routes } from '@/config/routes'
import { copy } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { useZodForm } from '@/lib/forms/useZodForm'

import { AuthFormScreen } from '../components/AuthFormScreen'
import { useRequestPasswordReset } from '../hooks/useAuthMutations'
import { useEmailParam } from '../hooks/useEmailParam'
import { forgotPasswordSchema } from '../schemas/authSchemas'

const t = copy.auth.forgotPassword

export function ForgotPasswordScreen() {
	const prefilledEmail = useEmailParam()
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
		<AuthFormScreen title={t.title} subtitle={t.subtitle}>
			<InlineMessage message={getErrorMessage(requestReset.error)} />
			<FormEmailField
				control={control}
				name='email'
				returnKeyType='send'
				onSubmitEditing={onSubmit}
				editable={!requestReset.isPending}
			/>
			<Button label={t.submit} loading={requestReset.isPending} onPress={onSubmit} />
		</AuthFormScreen>
	)
}
