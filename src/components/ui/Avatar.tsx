import { SymbolView } from 'expo-symbols'
import { StyleSheet, View } from 'react-native'

import { layout, radius, useTheme, useThemedStyles, type Theme } from '@/theme'

import { AppText } from './AppText'

export interface AvatarProps {
	/** One or two letters; a person icon when null. */
	initials: string | null
	size?: 'md' | 'lg'
}

/** Decorative: the name it stands for must be announced by the surrounding element. */
export function Avatar({ initials, size = 'lg' }: AvatarProps) {
	const styles = useThemedStyles(createStyles)
	const { colors } = useTheme()
	return (
		<View
			style={[styles.base, size === 'md' ? styles.md : styles.lg]}
			accessibilityElementsHidden
			importantForAccessibility='no-hide-descendants'
		>
			{initials ? (
				<AppText
					variant={size === 'md' ? 'label' : 'headline'}
					color='primary'
					maxFontSizeMultiplier={1.2}
				>
					{initials}
				</AppText>
			) : (
				<SymbolView
					name={{ ios: 'person.fill', android: 'person', web: 'person' }}
					size={size === 'md' ? layout.iconSize.md : layout.iconSize.lg}
					tintColor={colors.primary}
				/>
			)}
		</View>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		base: {
			borderRadius: radius.pill,
			alignItems: 'center',
			justifyContent: 'center',
			backgroundColor: colors.primarySubtle,
		},
		md: { width: layout.minTouchTarget, height: layout.minTouchTarget },
		lg: { width: layout.avatarSize, height: layout.avatarSize },
	})
