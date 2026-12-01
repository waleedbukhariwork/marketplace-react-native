import { Button, InlineMessage } from '@/components/ui'
import { copy } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'

import { useSignOut } from '../hooks/useAuthMutations'

export function SignOutButton() {
	const signOut = useSignOut()
	return (
		<>
			<InlineMessage message={getErrorMessage(signOut.error)} />
			<Button
				label={copy.common.signOut}
				variant='secondary'
				loading={signOut.isPending}
				onPress={() => signOut.mutate()}
			/>
		</>
	)
}
