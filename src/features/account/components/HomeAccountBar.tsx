import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { AppText, Avatar, BrandMark, Button } from '@/components/ui'
import { routes } from '@/config/routes'
import { useAppRoute } from '@/features/auth/hooks/useAppRoute'
import { useOwnProfile } from '@/features/auth/hooks/useOwnProfile'
import { useAuth } from '@/features/auth/providers/AuthProvider'
import { copy, formatMessage } from '@/i18n'
import { layout, motion, spacing } from '@/theme'

import { accountInitials } from './accountInitials'

const t = copy.account.home

/** Top of Home: a customer's greeting that opens Account, or the brand and sign-in for guests. */
export function HomeAccountBar() {
	const route = useAppRoute()
	return route === 'customer' ? <CustomerGreeting /> : <GuestBar showSignIn={route === 'guest'} />
}

function CustomerGreeting() {
	const { user } = useAuth()
	const profile = useOwnProfile()
	const fullName = profile.data?.full_name?.trim() || null

	return (
		<Pressable
			accessibilityRole='button'
			accessibilityLabel={fullName ? formatMessage(t.welcomeName, { name: fullName }) : t.welcome}
			accessibilityHint={t.openAccountHint}
			onPress={() => router.navigate(routes.shopAccount)}
			style={({ pressed }) => [styles.row, pressed && styles.pressed]}
		>
			<Avatar initials={accountInitials(fullName, user?.email)} size='md' />
			<View style={styles.text}>
				<AppText variant='caption' color='textSecondary'>
					{t.welcome}
				</AppText>
				{fullName ? (
					<AppText variant='headline' numberOfLines={1}>
						{fullName}
					</AppText>
				) : null}
			</View>
		</Pressable>
	)
}

function GuestBar({ showSignIn }: { showSignIn: boolean }) {
	return (
		<View style={styles.row}>
			<BrandMark size={layout.iconSize.xl} decorative />
			<AppText variant='title' accessibilityRole='header' style={styles.text}>
				{copy.app.name}
			</AppText>
			{showSignIn ? (
				<Button
					label={copy.account.signIn}
					accessibilityHint={t.signInHint}
					variant='secondary'
					fullWidth={false}
					onPress={() => router.push(routes.signIn)}
				/>
			) : null}
		</View>
	)
}

const styles = StyleSheet.create({
	row: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: spacing.md,
		minHeight: layout.minTouchTarget,
	},
	text: { flex: 1 },
	pressed: { opacity: motion.pressedOpacity },
})
