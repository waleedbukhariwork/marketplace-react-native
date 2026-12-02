import { router, useLocalSearchParams } from 'expo-router'
import { Controller } from 'react-hook-form'

import { FormEmailField, FormPasswordField, FormTextField } from '@/components/form'
import { Button, InlineMessage } from '@/components/ui'
import { routes } from '@/config/routes'
import { copy } from '@/i18n'
import { toAppError } from '@/lib/errors'
import { useZodForm } from '@/lib/forms/useZodForm'

import { AccountTypeSelector } from '../components/AccountTypeSelector'
import { AuthFormScreen } from '../components/AuthFormScreen'
import { useSignUp } from '../hooks/useAuthMutations'
import { PASSWORD_HINT, accountTypeSchema, signUpSchema } from '../schemas/authSchemas'

const t = copy.auth.signUp

export function SignUpScreen() {
	const params = useLocalSearchParams<{ accountType?: string }>()
	const signUp = useSignUp()
	const disabled = signUp.isPending
	const error = signUp.error ? toAppError(signUp.error) : null
	// Owner decision (ADR-028): a verified email is told it already has an account.
	const existingEmail =
		error?.code === 'user_already_exists' || error?.code === 'email_exists'
			? signUp.variables?.email
			: undefined

	const { control, submit, setFocus } = useZodForm(signUpSchema, {
		defaultValues: {
			fullName: '',
			email: '',
			password: '',
			confirmPassword: '',
			accountType: accountTypeSchema.catch('customer').parse(params.accountType),
		},
	})

	const onSubmit = submit((values) =>
		signUp.mutate(values, {
			onSuccess: (result) => {
				if (result.status === 'verification_required') {
					router.replace({ pathname: routes.verifyEmail, params: { email: result.email } })
				}
			},
		}),
	)

	return (
		<AuthFormScreen title={t.title} subtitle={t.subtitle}>
			<InlineMessage message={error?.userMessage} />
			{existingEmail ? (
				<>
					<Button
						label={t.signInInstead}
						variant='secondary'
						onPress={() =>
							router.replace({ pathname: routes.signIn, params: { email: existingEmail } })
						}
					/>
					<Button
						label={t.resetPassword}
						variant='ghost'
						onPress={() =>
							router.push({ pathname: routes.forgotPassword, params: { email: existingEmail } })
						}
					/>
				</>
			) : null}
			<Controller
				control={control}
				name='accountType'
				render={({ field }) => (
					<AccountTypeSelector value={field.value} onChange={field.onChange} disabled={disabled} />
				)}
			/>
			<FormTextField
				control={control}
				name='fullName'
				label={t.fullName}
				autoCapitalize='words'
				autoComplete='name'
				textContentType='name'
				returnKeyType='next'
				submitBehavior='submit'
				onSubmitEditing={() => setFocus('email')}
				editable={!disabled}
			/>
			<FormEmailField
				control={control}
				name='email'
				returnKeyType='next'
				submitBehavior='submit'
				onSubmitEditing={() => setFocus('password')}
				editable={!disabled}
			/>
			<FormPasswordField
				control={control}
				name='password'
				label={t.password}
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
			<Button label={t.submit} loading={signUp.isPending} onPress={onSubmit} />
			<Button label={t.signIn} variant='ghost' onPress={() => router.replace(routes.signIn)} />
		</AuthFormScreen>
	)
}
