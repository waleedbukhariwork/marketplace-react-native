import { router } from 'expo-router'

import { ScreenHeader } from '@/components/shared/ScreenHeader'
import { AppText, Button, Column, Screen } from '@/components/ui'
import { routes } from '@/config/routes'
import { SignOutButton } from '@/features/auth/components/SignOutButton'
import { useAppRoute } from '@/features/auth/hooks/useAppRoute'
import { useGreeting } from '@/features/auth/hooks/useGreeting'
import { useRequireAccount } from '@/features/auth/hooks/useRequireAccount'
import { useAuth } from '@/features/auth/providers/AuthProvider'
import { copy, formatMessage } from '@/i18n'

const t = copy.account

export function AccountScreen() {
	const route = useAppRoute()
	return route === 'guest' ? <GuestAccount /> : <SignedInAccount />
}

function GuestAccount() {
	const requireAccount = useRequireAccount()
	return (
		<Screen scroll edges={['top', 'left', 'right']}>
			<ScreenHeader title={t.title} />
			<Column gap='xl'>
				<Column gap='sm'>
					<AppText variant='headline' accessibilityRole='header'>
						{t.guestTitle}
					</AppText>
					<AppText variant='callout' color='textSecondary'>
						{t.guestDescription}
					</AppText>
				</Column>
				<Column gap='sm'>
					<Button label={t.signIn} onPress={() => router.push(routes.signIn)} />
					<Button
						label={t.createAccount}
						variant='secondary'
						onPress={() =>
							router.push({ pathname: routes.signUp, params: { accountType: 'customer' } })
						}
					/>
					<Button
						label={t.orders}
						variant='secondary'
						onPress={() => requireAccount(routes.shopOrders)}
					/>
					<Button
						label={t.wishlist}
						variant='secondary'
						onPress={() => requireAccount(routes.shopWishlist)}
					/>
					<Button
						label={t.addresses}
						variant='secondary'
						onPress={() => requireAccount(routes.shopAddresses)}
					/>
					<Button
						label={t.sell}
						variant='ghost'
						onPress={() =>
							router.push({ pathname: routes.signUp, params: { accountType: 'vendor' } })
						}
					/>
				</Column>
			</Column>
		</Screen>
	)
}

function SignedInAccount() {
	const greeting = useGreeting()
	const { user } = useAuth()
	return (
		<Screen scroll edges={['top', 'left', 'right']} footer={<SignOutButton />}>
			<ScreenHeader title={greeting} />
			<Column gap='xl'>
				{user?.email ? (
					<AppText variant='callout' color='textSecondary'>
						{formatMessage(t.signedInAs, { email: user.email })}
					</AppText>
				) : null}
				<Column gap='sm'>
					<Button
						label={t.orders}
						variant='secondary'
						onPress={() => router.push(routes.shopOrders)}
					/>
					<Button
						label={t.wishlist}
						variant='secondary'
						onPress={() => router.push(routes.shopWishlist)}
					/>
					<Button
						label={t.addresses}
						variant='secondary'
						onPress={() => router.push(routes.shopAddresses)}
					/>
					<Button
						label={t.profile}
						variant='secondary'
						onPress={() => router.push(routes.shopProfile)}
					/>
					<Button
						label={t.security}
						variant='secondary'
						onPress={() => router.push(routes.shopSecurity)}
					/>
					<Button
						label={t.notifications}
						variant='secondary'
						onPress={() => router.push(routes.shopNotifications)}
					/>
				</Column>
			</Column>
		</Screen>
	)
}
