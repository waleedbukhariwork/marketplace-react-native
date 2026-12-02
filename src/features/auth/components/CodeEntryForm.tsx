import { useEffect, type ReactNode } from 'react'

import { FormOtpField } from '@/components/form'
import { Button, InlineMessage } from '@/components/ui'
import { appConfig } from '@/config/app'
import { formatMessage } from '@/i18n'
import { getErrorMessage, toAppError } from '@/lib/errors'
import { useZodForm } from '@/lib/forms/useZodForm'
import { useSingleFlight } from '@/lib/query/useSingleFlight'

import { AuthFormScreen } from './AuthFormScreen'
import { ResendCode } from './ResendCode'
import { verifyCodeSchema } from '../schemas/authSchemas'
import type { CodePurpose } from '../types'

/** What code entry needs from a verify mutation; any `useMutation` result satisfies it. */
export interface CodeVerification {
	mutateAsync: (variables: { email: string; code: string }) => Promise<void>
	isPending: boolean
	error: Error | null
}

export interface CodeEntryFormProps {
	email: string
	purpose: CodePurpose
	title: string
	/** May use `{email}`, `{length}` and `{minutes}`. */
	subtitleTemplate: string
	codeLabel: string
	submitLabel: string
	verification: CodeVerification
	footer?: ReactNode
}

const codeFacts = {
	length: appConfig.auth.otpLength,
	minutes: Math.round(appConfig.auth.otpExpirySeconds / 60),
}

/** The one code-entry screen body, shared by email verification and password reset. */
export function CodeEntryForm({
	email,
	purpose,
	title,
	subtitleTemplate,
	codeLabel,
	submitLabel,
	verification,
	footer,
}: CodeEntryFormProps) {
	const runOnce = useSingleFlight()
	const { control, submit, resetField, setFocus } = useZodForm(verifyCodeSchema, {
		defaultValues: { code: '' },
	})
	const { mutateAsync, isPending, error } = verification

	const onSubmit = submit(({ code }) => runOnce(() => mutateAsync({ email, code })))

	// A rejected code is useless: clear it for a fresh attempt. Transient failures keep the digits.
	useEffect(() => {
		if (error && toAppError(error).kind === 'authentication') {
			resetField('code')
			setFocus('code')
		}
	}, [error, resetField, setFocus])

	return (
		<AuthFormScreen
			title={title}
			subtitle={formatMessage(subtitleTemplate, { email, ...codeFacts })}
		>
			<InlineMessage message={getErrorMessage(error)} />
			<FormOtpField
				control={control}
				name='code'
				label={codeLabel}
				autoFocus
				editable={!isPending}
				onComplete={onSubmit}
			/>
			<Button label={submitLabel} loading={isPending} onPress={onSubmit} />
			<ResendCode purpose={purpose} email={email} />
			{footer}
		</AuthFormScreen>
	)
}
