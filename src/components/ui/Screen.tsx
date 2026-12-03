import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView, type Edge } from 'react-native-safe-area-context'

import { layout, spacing, useThemedStyles, type Theme } from '@/theme'

import { BottomInset } from './BottomInset'

export interface ScreenProps {
	children: ReactNode
	scroll?: boolean
	/** Vertically centers content that fits; taller content starts at the top and scrolls. */
	centerContent?: boolean
	/** Pinned below the content, above the keyboard. */
	footer?: ReactNode
	/** Omit 'top' when a navigation header already insets it. */
	edges?: Edge[]
	testID?: string
}

export function Screen({
	children,
	scroll = false,
	centerContent = false,
	footer,
	edges = ['top', 'bottom', 'left', 'right'],
	testID,
}: ScreenProps) {
	const styles = useThemedStyles(createStyles)

	const body = scroll ? (
		<ScrollView
			contentContainerStyle={[styles.scrollContent, centerContent && styles.centered]}
			keyboardShouldPersistTaps='handled'
			keyboardDismissMode='interactive'
			showsVerticalScrollIndicator={false}
			testID='screen-scroll'
		>
			<View style={styles.inner}>{children}</View>
		</ScrollView>
	) : (
		<View style={[styles.inner, styles.fill, centerContent && styles.centered]}>{children}</View>
	)

	return (
		<SafeAreaView style={styles.root} edges={edges} testID={testID}>
			<KeyboardAvoidingView
				style={styles.fill}
				behavior={Platform.OS === 'ios' ? 'padding' : undefined}
			>
				{body}
				{footer ? (
					<BottomInset>
						<View style={[styles.inner, styles.footer]}>{footer}</View>
					</BottomInset>
				) : null}
			</KeyboardAvoidingView>
		</SafeAreaView>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		root: { flex: 1, backgroundColor: colors.background },
		fill: { flex: 1 },
		// flexGrow lets short content fill the viewport (so it can center) and long content scroll.
		scrollContent: { flexGrow: 1, paddingVertical: spacing.xl },
		centered: { justifyContent: 'center' },
		inner: {
			width: '100%',
			maxWidth: layout.maxContentWidth,
			alignSelf: 'center',
			paddingHorizontal: layout.screenPaddingHorizontal,
		},
		footer: { paddingTop: spacing.md, paddingBottom: spacing.lg, gap: spacing.sm },
	})
