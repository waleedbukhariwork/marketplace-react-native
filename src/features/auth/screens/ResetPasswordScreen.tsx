import { FormCodeField, FormPasswordField } from '@/components/form'
import { Button, InlineMessage } from '@/components/ui'
import { routes } from '@/config/routes'
import { copy, formatMessage } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { useZodForm } from '@/lib/forms/useZodForm'

import { AuthFormScreen } from '../components/AuthFormScreen'
import { MissingEmailState } from '../components/MissingEmailState'
import { ResendCode } from '../components/ResendCode'
import { useRequestPasswordReset, useResetPassword } from '../hooks/useAuthMutations'
import { useEmailParam } from '../hooks/useEmailParam'
import { PASSWORD_HINT, resetPasswordSchema } from '../schemas/authSchemas'

const t = copy.auth.resetPassword

export function ResetPasswordScreen() {
	const email = useEmailParam()
	if (!email) {
		return <MissingEmailState actionLabel={t.restart} actionHref={routes.forgotPassword} />
	}
	return <ResetPasswordForm email={email} />
}

// On success the user is signed in and the route guards take them home.
function ResetPasswordForm({ email }: { email: string }) {
	const reset = useResetPassword()
	const resend = useRequestPasswordReset()
	const disabled = reset.isPending

	const { control, submit, setFocus } = useZodForm(resetPasswordSchema, {
		defaultValues: { code: '', password: '', confirmPassword: '' },
	})

	const onSubmit = submit((values) => reset.mutate({ email, values }))

	return (
		<AuthFormScreen title={t.title} subtitle={formatMessage(t.subtitle, { email })}>
			<InlineMessage message={getErrorMessage(reset.error ?? resend.error)} />
			<FormCodeField
				control={control}
				name='code'
				label={t.code}
				returnKeyType='next'
				submitBehavior='submit'
				onSubmitEditing={() => setFocus('password')}
				editable={!disabled}
			/>
			<FormPasswordField
				control={control}
				name='password'
				label={t.newPassword}
				purpose='new'
				hint={PASSWORD_HINT}
				returnKeyType='next'
				submitBehavior='submit'
				onSubmitEditing={() => setFocus('confirmPassword')}
				editable={!disabled}
			/>
			<FormPasswordField
				control={control}
				name='confirmPassword'
				label={t.confirmPassword}
				purpose='new'
				returnKeyType='go'
				onSubmitEditing={onSubmit}
				editable={!disabled}
			/>
			<Button label={t.submit} loading={reset.isPending} onPress={onSubmit} />
			<ResendCode
				onResend={() => resend.mutate({ email })}
				isPending={resend.isPending}
				isSuccess={resend.isSuccess}
			/>
		</AuthFormScreen>
	)
}
