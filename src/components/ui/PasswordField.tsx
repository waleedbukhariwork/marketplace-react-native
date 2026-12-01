import { SymbolView } from 'expo-symbols'
import { useState } from 'react'
import { Pressable, StyleSheet } from 'react-native'

import { copy } from '@/i18n'
import { layout, motion, useTheme } from '@/theme'

import { TextField, type TextFieldProps } from './TextField'

export type PasswordFieldProps = Omit<TextFieldProps, 'secureTextEntry' | 'trailingAccessory'>

export function PasswordField(props: PasswordFieldProps) {
	const { colors } = useTheme()
	const [visible, setVisible] = useState(false)

	return (
		<TextField
			autoCapitalize='none'
			autoCorrect={false}
			spellCheck={false}
			{...props}
			secureTextEntry={!visible}
			trailingAccessory={
				<Pressable
					accessibilityRole='button'
					accessibilityLabel={visible ? copy.common.hidePassword : copy.common.showPassword}
					onPress={() => setVisible((current) => !current)}
					style={({ pressed }) => [styles.toggle, pressed && { opacity: motion.pressedOpacity }]}
				>
					<SymbolView
						name={
							visible
								? { ios: 'eye.slash', android: 'visibility_off', web: 'visibility_off' }
								: { ios: 'eye', android: 'visibility', web: 'visibility' }
						}
						size={layout.iconSize.md}
						tintColor={colors.textSecondary}
					/>
				</Pressable>
			}
		/>
	)
}

const styles = StyleSheet.create({
	toggle: {
		width: layout.minTouchTarget,
		height: layout.minTouchTarget,
		alignItems: 'center',
		justifyContent: 'center',
	},
})
