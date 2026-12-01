import { router } from 'expo-router'

import { FormCodeField } from '@/components/form'
import { Button, InlineMessage } from '@/components/ui'
import { routes } from '@/config/routes'
import { copy, formatMessage } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { useZodForm } from '@/lib/forms/useZodForm'

import { AuthFormScreen } from '../components/AuthFormScreen'
import { MissingEmailState } from '../components/MissingEmailState'
import { ResendCode } from '../components/ResendCode'
import { useResendVerificationCode, useVerifyEmail } from '../hooks/useAuthMutations'
import { useEmailParam } from '../hooks/useEmailParam'
import { verifyEmailSchema } from '../schemas/authSchemas'

const t = copy.auth.verifyEmail

export function VerifyEmailScreen() {
	const email = useEmailParam()
	if (!email) return <MissingEmailState actionLabel={t.restart} actionHref={routes.signUp} />
	return <VerifyEmailForm email={email} />
}

function VerifyEmailForm({ email }: { email: string }) {
	const verify = useVerifyEmail()
	const resend = useResendVerificationCode()
	const { control, submit } = useZodForm(verifyEmailSchema, {
		defaultValues: { code: '' },
	})

	const onSubmit = submit(({ code }) => verify.mutate({ email, code }))

	return (
		<AuthFormScreen title={t.title} subtitle={formatMessage(t.subtitle, { email })}>
			<InlineMessage message={getErrorMessage(verify.error ?? resend.error)} />
			<FormCodeField
				control={control}
				name='code'
				label={t.code}
				returnKeyType='go'
				onSubmitEditing={onSubmit}
				editable={!verify.isPending}
			/>
			<Button label={t.submit} loading={verify.isPending} onPress={onSubmit} />
			<ResendCode
				onResend={() => resend.mutate(email)}
				isPending={resend.isPending}
				isSuccess={resend.isSuccess}
			/>
			<Button label={t.signIn} variant='ghost' onPress={() => router.replace(routes.signIn)} />
		</AuthFormScreen>
	)
}
