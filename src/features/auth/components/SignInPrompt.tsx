import { router } from 'expo-router'

import { Button, Column, EmptyState, type EmptyStateProps } from '@/components/ui'
import { routes } from '@/config/routes'
import { copy } from '@/i18n'

export type SignInPromptProps = Pick<EmptyStateProps, 'icon' | 'title' | 'description'>

/** What a guest sees in place of an account-only list (wishlist, cart): sign in or sign up. */
export function SignInPrompt({ icon, title, description }: SignInPromptProps) {
	return (
		<EmptyState
			icon={icon}
			title={title}
			description={description}
			action={
				<Column gap='sm'>
					<Button label={copy.account.signIn} onPress={() => router.push(routes.signIn)} />
					<Button
						label={copy.account.createAccount}
						variant='secondary'
						onPress={() =>
							router.push({ pathname: routes.signUp, params: { accountType: 'customer' } })
						}
					/>
				</Column>
			}
		/>
	)
}
