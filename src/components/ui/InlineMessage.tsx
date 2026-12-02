import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import { StyleSheet, View } from 'react-native'

import { layout, radius, spacing, useThemedStyles, type Theme } from '@/theme'

import { AppText } from './AppText'

type Tone = 'error' | 'success'

const ICONS: Record<Tone, SymbolViewProps['name']> = {
	error: { ios: 'exclamationmark.circle.fill', android: 'error', web: 'error' },
	success: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
}

export interface InlineMessageProps {
	message: string | null | undefined
	tone?: Tone
	/** False when the caller announces the message itself, so Android does not read it twice. */
	live?: boolean
	testID?: string
}

/** Screen-reader-announced status banner. Renders nothing without a message. */
export function InlineMessage({
	message,
	tone = 'error',
	live = true,
	testID,
}: InlineMessageProps) {
	const styles = useThemedStyles(createStyles)
	if (!message) return null

	const isError = tone === 'error'
	return (
		<View
			style={[styles.container, isError ? styles.error : styles.success]}
			accessible
			accessibilityRole={isError ? 'alert' : 'text'}
			accessibilityLiveRegion={!live ? 'none' : isError ? 'assertive' : 'polite'}
			testID={testID ?? `inline-message-${tone}`}
		>
			<SymbolView
				name={ICONS[tone]}
				size={layout.iconSize.sm}
				tintColor={isError ? styles.errorIcon.color : styles.successIcon.color}
			/>
			<AppText variant='callout' color={isError ? 'danger' : 'success'} style={styles.text}>
				{message}
			</AppText>
		</View>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		container: {
			flexDirection: 'row',
			alignItems: 'flex-start',
			gap: spacing.sm,
			padding: spacing.md,
			borderRadius: radius.md,
		},
		error: { backgroundColor: colors.dangerSubtle },
		success: { backgroundColor: colors.successSubtle },
		errorIcon: { color: colors.danger },
		successIcon: { color: colors.success },
		text: { flex: 1 },
	})
