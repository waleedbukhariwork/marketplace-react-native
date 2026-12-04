import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { AppText, Avatar } from '@/components/ui'
import { routes } from '@/config/routes'
import { useOwnProfile } from '@/features/auth/hooks/useOwnProfile'
import { useAuth } from '@/features/auth/providers/AuthProvider'
import { copy } from '@/i18n'
import { layout, motion, spacing, useThemedStyles, type Theme } from '@/theme'

import { accountInitials } from './accountInitials'

const t = copy.account

/** Initials, name and email of the signed-in customer; "Add your name" once the profile has none. */
export function AccountHeader() {
	const styles = useThemedStyles(createStyles)
	const { user } = useAuth()
	const profile = useOwnProfile()
	const fullName = profile.data?.full_name?.trim() || null
	const email = user?.email ?? null
	const initials = accountInitials(fullName, email)

	return (
		<View style={styles.row}>
			<Avatar initials={initials} />
			<View style={styles.text}>
				{fullName ? (
					<AppText variant='headline'>{fullName}</AppText>
				) : profile.isSuccess ? (
					<Pressable
						accessibilityRole='button'
						accessibilityHint={t.addNameHint}
						onPress={() => router.push(routes.shopProfile)}
						style={({ pressed }) => [styles.addName, pressed && styles.pressed]}
					>
						<AppText variant='bodyStrong' color='primary'>
							{t.addName}
						</AppText>
					</Pressable>
				) : null}
				{email ? (
					<AppText variant='callout' color='textSecondary'>
						{email}
					</AppText>
				) : null}
			</View>
		</View>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },

		text: { flex: 1, gap: spacing.xxs },
		addName: {
			minHeight: layout.minTouchTarget,
			justifyContent: 'center',
			alignSelf: 'flex-start',
		},
		pressed: { opacity: motion.pressedOpacity },
	})
