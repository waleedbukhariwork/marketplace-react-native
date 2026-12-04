import type { ReactElement } from 'react'
import { StyleSheet, View } from 'react-native'

import { AppText, Button, EmptyState } from '@/components/ui'
import { copy } from '@/i18n'
import { spacing } from '@/theme'

export function OfflineState() {
	return (
		<EmptyState
			icon={{ ios: 'wifi.slash', android: 'wifi_off', web: 'wifi_off' }}
			title={copy.common.offlineTitle}
			description={copy.common.offlineDescription}
		/>
	)
}

export interface LoadingPlaceholderProps {
	skeleton: ReactElement
	label?: string
}

/** A skeleton announced as one busy progress indicator. */
export function LoadingPlaceholder({
	skeleton,
	label = copy.common.loading,
}: LoadingPlaceholderProps) {
	return (
		<View
			accessible
			accessibilityRole='progressbar'
			accessibilityLabel={label}
			accessibilityState={{ busy: true }}
		>
			{skeleton}
		</View>
	)
}

export function InlineOfflineState() {
	return (
		<AppText variant='callout' color='textSecondary'>
			{copy.common.offlineDescription}
		</AppText>
	)
}

export interface InlineErrorStateProps {
	message: string
	onRetry: () => void
	isRetrying: boolean
}

export function InlineErrorState({ message, onRetry, isRetrying }: InlineErrorStateProps) {
	return (
		<View style={styles.inline}>
			<AppText variant='callout' color='danger' accessibilityRole='alert'>
				{message}
			</AppText>
			<Button
				label={copy.common.tryAgain}
				variant='secondary'
				fullWidth={false}
				loading={isRetrying}
				onPress={onRetry}
			/>
		</View>
	)
}

const styles = StyleSheet.create({
	inline: { gap: spacing.sm, alignItems: 'flex-start' },
})
