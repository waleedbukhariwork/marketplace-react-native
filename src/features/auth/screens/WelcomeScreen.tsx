import { router } from 'expo-router'
import { SymbolView } from 'expo-symbols'
import { StyleSheet, View } from 'react-native'

import { AppText, Button, Screen } from '@/components/ui'
import { routes } from '@/config/routes'
import { copy } from '@/i18n'
import { layout, radius, spacing, useThemedStyles, type Theme } from '@/theme'

const t = copy.auth.welcome

export function WelcomeScreen() {
	const styles = useThemedStyles(createStyles)

	return (
		<Screen
			footer={
				<>
					<Button
						label={t.startShopping}
						onPress={() =>
							router.push({ pathname: routes.signUp, params: { accountType: 'customer' } })
						}
					/>
					<Button
						label={t.sell}
						variant='secondary'
						onPress={() =>
							router.push({ pathname: routes.signUp, params: { accountType: 'vendor' } })
						}
					/>
					<Button
						label={t.haveAccount}
						variant='ghost'
						onPress={() => router.push(routes.signIn)}
					/>
				</>
			}
		>
			<View style={styles.hero}>
				<View style={styles.mark} accessibilityElementsHidden importantForAccessibility='no'>
					<SymbolView
						name={{ ios: 'bolt.fill', android: 'bolt', web: 'bolt' }}
						size={layout.iconSize.xl}
						tintColor={styles.markIcon.color}
					/>
				</View>
				<AppText variant='display' accessibilityRole='header'>
					{copy.app.name}
				</AppText>
				<AppText variant='body' color='textSecondary' style={styles.tagline}>
					{copy.app.tagline}
				</AppText>
			</View>
		</Screen>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		hero: { flex: 1, justifyContent: 'center', gap: spacing.md },
		mark: {
			width: 72,
			height: 72,
			borderRadius: radius.xl,
			alignItems: 'center',
			justifyContent: 'center',
			backgroundColor: colors.primary,
			marginBottom: spacing.md,
		},
		markIcon: { color: colors.onPrimary },
		tagline: { maxWidth: 340 },
	})
