import { router } from 'expo-router'

import { Button } from '@/components/ui'
import { routes } from '@/config/routes'
import { copy } from '@/i18n'

import { CodeEntryForm } from '../components/CodeEntryForm'
import { MissingEmailState } from '../components/MissingEmailState'
import { useVerifyEmail } from '../hooks/useAuthMutations'
import { useEmailParam } from '../hooks/useEmailParam'

const t = copy.auth.verifyEmail

// On success Supabase signs the user in and the route guards take them home.
export function VerifyEmailScreen() {
	const email = useEmailParam()
	if (!email) return <MissingEmailState actionLabel={t.restart} actionHref={routes.signUp} />
	return <VerifyEmailForm email={email} />
}

function VerifyEmailForm({ email }: { email: string }) {
	const verification = useVerifyEmail()
	return (
		<CodeEntryForm
			email={email}
			purpose='signup'
			title={t.title}
			subtitleTemplate={t.subtitle}
			codeLabel={t.code}
			submitLabel={t.submit}
			verification={verification}
			footer={
				<Button label={t.signIn} variant='ghost' onPress={() => router.replace(routes.signIn)} />
			}
		/>
	)
}
