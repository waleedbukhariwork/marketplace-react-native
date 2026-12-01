import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { layout, radius, spacing, useThemedStyles, type Theme } from '@/theme'

import { AppText } from './AppText'

export interface EmptyStateProps {
	icon: SymbolViewProps['name']
	title: string
	description?: string
	action?: ReactNode
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
	const styles = useThemedStyles(createStyles)
	return (
		<View style={styles.container}>
			<View style={styles.iconWrap} accessibilityElementsHidden importantForAccessibility='no'>
				<SymbolView name={icon} size={layout.iconSize.lg} tintColor={styles.icon.color} />
			</View>
			<AppText variant='headline' align='center' accessibilityRole='header'>
				{title}
			</AppText>
			{description ? (
				<AppText variant='callout' color='textSecondary' align='center'>
					{description}
				</AppText>
			) : null}
			{action ? <View style={styles.action}>{action}</View> : null}
		</View>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		container: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl },
		iconWrap: {
			width: 64,
			height: 64,
			borderRadius: radius.xl,
			alignItems: 'center',
			justifyContent: 'center',
			backgroundColor: colors.primarySubtle,
			marginBottom: spacing.sm,
		},
		icon: { color: colors.primary },
		action: { marginTop: spacing.lg, alignSelf: 'stretch' },
	})
