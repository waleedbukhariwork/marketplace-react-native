import { router } from 'expo-router'

import { Button } from '@/components/ui'
import { routes } from '@/config/routes'
import { copy } from '@/i18n'

import { CodeEntryForm } from '../components/CodeEntryForm'
import { MissingEmailState } from '../components/MissingEmailState'
import { useVerifyRecoveryCode } from '../hooks/useAuthMutations'
import { useEmailParam } from '../hooks/useEmailParam'

const t = copy.auth.resetPassword

// Step 2 of 3. A verified code confines the user to /new-password through the route guards.
export function ResetPasswordCodeScreen() {
	const email = useEmailParam()
	if (!email) {
		return <MissingEmailState actionLabel={t.restart} actionHref={routes.forgotPassword} />
	}
	return <ResetPasswordCodeForm email={email} />
}

function ResetPasswordCodeForm({ email }: { email: string }) {
	const verification = useVerifyRecoveryCode()
	return (
		<CodeEntryForm
			email={email}
			purpose='recovery'
			title={t.title}
			subtitleTemplate={t.subtitle}
			codeLabel={t.code}
			submitLabel={t.submit}
			verification={verification}
			footer={
				<Button
					label={t.changeEmail}
					variant='ghost'
					onPress={() => router.replace(routes.forgotPassword)}
				/>
			}
		/>
	)
}
