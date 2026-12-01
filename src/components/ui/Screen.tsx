import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView, type Edge } from 'react-native-safe-area-context'

import { layout, spacing, useThemedStyles, type Theme } from '@/theme'

export interface ScreenProps {
	children: ReactNode
	scroll?: boolean
	/** Pinned below the content, above the keyboard. */
	footer?: ReactNode
	/** Omit 'top' when a navigation header already insets it. */
	edges?: Edge[]
	testID?: string
}

export function Screen({
	children,
	scroll = false,
	footer,
	edges = ['top', 'bottom', 'left', 'right'],
	testID,
}: ScreenProps) {
	const styles = useThemedStyles(createStyles)

	const body = scroll ? (
		<ScrollView
			contentContainerStyle={styles.scrollContent}
			keyboardShouldPersistTaps='handled'
			keyboardDismissMode='interactive'
			showsVerticalScrollIndicator={false}
		>
			<View style={styles.inner}>{children}</View>
		</ScrollView>
	) : (
		<View style={[styles.inner, styles.fill]}>{children}</View>
	)

	return (
		<SafeAreaView style={styles.root} edges={edges} testID={testID}>
			<KeyboardAvoidingView
				style={styles.fill}
				behavior={Platform.OS === 'ios' ? 'padding' : undefined}
			>
				{body}
				{footer ? <View style={[styles.inner, styles.footer]}>{footer}</View> : null}
			</KeyboardAvoidingView>
		</SafeAreaView>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		root: { flex: 1, backgroundColor: colors.background },
		fill: { flex: 1 },
		scrollContent: { flexGrow: 1, paddingVertical: spacing.xl },
		inner: {
			width: '100%',
			maxWidth: layout.maxContentWidth,
			alignSelf: 'center',
			paddingHorizontal: layout.screenPaddingHorizontal,
		},
		footer: { paddingTop: spacing.md, paddingBottom: spacing.lg, gap: spacing.sm },
	})
