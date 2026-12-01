import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { AppText, BrandMark, Button, Screen } from '@/components/ui'
import { routes } from '@/config/routes'
import { copy } from '@/i18n'
import { spacing } from '@/theme'

const t = copy.auth.welcome

export function WelcomeScreen() {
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
				<BrandMark size={88} decorative style={styles.mark} />
				<AppText variant='display' align='center' accessibilityRole='header'>
					{copy.app.name}
				</AppText>
				<AppText variant='body' color='textSecondary' align='center' style={styles.tagline}>
					{copy.app.tagline}
				</AppText>
			</View>
		</Screen>
	)
}

const styles = StyleSheet.create({
	hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
	mark: { marginBottom: spacing.md },
	tagline: { maxWidth: 340 },
})
