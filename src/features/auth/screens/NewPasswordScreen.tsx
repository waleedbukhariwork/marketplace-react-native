import { useWatch } from 'react-hook-form'

import { FormPasswordField } from '@/components/form'
import { Button, InlineMessage } from '@/components/ui'
import { copy, formatMessage } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { useZodForm } from '@/lib/forms/useZodForm'
import { useSingleFlight } from '@/lib/query/useSingleFlight'

import { AuthFormScreen } from '../components/AuthFormScreen'
import { PasswordRequirements } from '../components/PasswordRequirements'
import { useCancelRecovery, useUpdatePassword } from '../hooks/useAuthMutations'
import { useAuth } from '../providers/AuthProvider'
import { newPasswordFormSchema } from '../schemas/authSchemas'

const t = copy.auth.newPassword

/**
 * Step 3 of 3, reachable only with a recovery session. Success ends recovery and the route
 * guards take the user home; cancelling discards the recovery session.
 */
export function NewPasswordScreen() {
	const { user } = useAuth()
	const update = useUpdatePassword()
	const cancel = useCancelRecovery()
	const runOnce = useSingleFlight()
	const busy = update.isPending || cancel.isPending

	const { control, submit, setFocus } = useZodForm(newPasswordFormSchema, {
		defaultValues: { password: '', confirmPassword: '' },
	})
	const password = useWatch({ control, name: 'password' })

	const onSubmit = submit((values) => runOnce(() => update.mutateAsync(values.password)))
	const onCancel = () => runOnce(() => cancel.mutateAsync())

	return (
		<AuthFormScreen
			title={t.title}
			subtitle={user?.email ? formatMessage(t.subtitle, { email: user.email }) : t.subtitleFallback}
		>
			<InlineMessage message={getErrorMessage(update.error ?? cancel.error)} />
			<FormPasswordField
				control={control}
				name='password'
				label={t.newPassword}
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
				label={t.confirmPassword}
				purpose='new'
				returnKeyType='go'
				onSubmitEditing={onSubmit}
				editable={!busy}
			/>
			<Button label={t.submit} loading={update.isPending} disabled={busy} onPress={onSubmit} />
			<Button
				label={t.cancel}
				variant='ghost'
				loading={cancel.isPending}
				disabled={busy}
				onPress={onCancel}
			/>
		</AuthFormScreen>
	)
}
