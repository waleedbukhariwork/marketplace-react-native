import { SymbolView } from 'expo-symbols'
import { StyleSheet, View } from 'react-native'

import { AppText } from '@/components/ui'
import { copy, formatMessage } from '@/i18n'
import { layout, spacing, useTheme } from '@/theme'

import { PASSWORD_REQUIREMENTS } from '../schemas/authSchemas'

const t = copy.auth.newPassword

/** Live checklist of the password rules the schema (and the server) enforce. */
export function PasswordRequirements({ password }: { password: string }) {
	const { colors } = useTheme()
	return (
		<View style={styles.list} accessibilityLabel={t.requirements}>
			{PASSWORD_REQUIREMENTS.map(({ key, label, isMet }) => {
				const met = isMet(password)
				return (
					<View
						key={key}
						testID={`password-requirement-${key}`}
						style={styles.item}
						accessible
						accessibilityLabel={formatMessage(met ? t.requirementMet : t.requirementUnmet, {
							requirement: label,
						})}
					>
						<SymbolView
							name={
								met
									? { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }
									: {
											ios: 'circle',
											android: 'radio_button_unchecked',
											web: 'radio_button_unchecked',
										}
							}
							size={layout.iconSize.sm}
							tintColor={met ? colors.success : colors.textTertiary}
						/>
						<AppText variant='caption' color={met ? 'success' : 'textSecondary'}>
							{label}
						</AppText>
					</View>
				)
			})}
		</View>
	)
}

const styles = StyleSheet.create({
	list: { gap: spacing.xs },
	item: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
})
