import { router } from 'expo-router'
import { StyleSheet } from 'react-native'

import { FormEmailField, FormPasswordField } from '@/components/form'
import { Button, InlineMessage } from '@/components/ui'
import { routes } from '@/config/routes'
import { copy } from '@/i18n'
import { toAppError } from '@/lib/errors'
import { useZodForm } from '@/lib/forms/useZodForm'
import { spacing } from '@/theme'

import { AuthFormScreen } from '../components/AuthFormScreen'
import { useSignIn } from '../hooks/useAuthMutations'
import { useEmailParam } from '../hooks/useEmailParam'
import { emailSchema, signInSchema } from '../schemas/authSchemas'

const t = copy.auth.signIn

export function SignInScreen() {
	const prefilledEmail = useEmailParam()
	const signIn = useSignIn()
	const { control, submit, setFocus, getValues } = useZodForm(signInSchema, {
		defaultValues: { email: prefilledEmail ?? '', password: '' },
	})

	const error = signIn.error ? toAppError(signIn.error) : null
	const onSubmit = submit((values) => signIn.mutate(values))

	const goToVerification = () => {
		const email = emailSchema.safeParse(getValues('email'))
		if (email.success) {
			router.push({ pathname: routes.verifyEmail, params: { email: email.data } })
		}
	}

	return (
		<AuthFormScreen title={t.title} subtitle={t.subtitle}>
			<InlineMessage message={error?.userMessage} />
			{error?.code === 'email_not_confirmed' ? (
				<Button label={t.enterVerificationCode} variant='secondary' onPress={goToVerification} />
			) : null}
			<FormEmailField
				control={control}
				name='email'
				returnKeyType='next'
				submitBehavior='submit'
				onSubmitEditing={() => setFocus('password')}
				editable={!signIn.isPending}
			/>
			<FormPasswordField
				control={control}
				name='password'
				label={t.password}
				purpose='current'
				returnKeyType='go'
				onSubmitEditing={onSubmit}
				editable={!signIn.isPending}
			/>
			<Button
				label={t.forgotPassword}
				variant='ghost'
				fullWidth={false}
				style={styles.forgot}
				onPress={() => router.push(routes.forgotPassword)}
			/>
			<Button label={t.submit} loading={signIn.isPending} onPress={onSubmit} />
			<Button
				label={t.createAccount}
				variant='ghost'
				onPress={() => router.replace(routes.signUp)}
			/>
		</AuthFormScreen>
	)
}

const styles = StyleSheet.create({
	forgot: { alignSelf: 'flex-end', paddingHorizontal: 0, marginTop: -spacing.sm },
})
