import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { BottomInset } from '@/components/ui'
import { layout, spacing, useThemedStyles, type Theme } from '@/theme'

/** Actions fixed to the bottom of a screen, clear of the home indicator and any tab bar. */
export function BottomBar({ children }: { children: ReactNode }) {
	const styles = useThemedStyles(createStyles)
	return (
		<BottomInset>
			<View style={styles.bar}>{children}</View>
		</BottomInset>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		bar: {
			paddingHorizontal: layout.screenPaddingHorizontal,
			paddingVertical: spacing.md,
			borderTopWidth: StyleSheet.hairlineWidth,
			borderTopColor: colors.border,
			backgroundColor: colors.background,
		},
	})
