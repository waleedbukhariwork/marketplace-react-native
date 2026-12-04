import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { layout, spacing, useTheme } from '@/theme'

/** An icon beside one or more lines of text, inside an `InfoCard`. */
export function InfoRow({
	icon,
	children,
}: {
	icon: SymbolViewProps['name']
	children: ReactNode
}) {
	const { colors } = useTheme()
	return (
		<View style={styles.row}>
			<View accessibilityElementsHidden importantForAccessibility='no-hide-descendants'>
				<SymbolView name={icon} size={layout.iconSize.md} tintColor={colors.textSecondary} />
			</View>
			<View style={styles.text}>{children}</View>
		</View>
	)
}

const styles = StyleSheet.create({
	row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
	text: { flex: 1, gap: spacing.xxs },
})
