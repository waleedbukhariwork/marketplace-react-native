import type { ReactElement } from 'react'
import { StyleSheet, View } from 'react-native'

import { AppText, Button, EmptyState } from '@/components/ui'
import { copy } from '@/i18n'
import { spacing } from '@/theme'

/** Nothing to show yet and the request is waiting for connectivity. */
export function OfflineState() {
	return (
		<EmptyState
			icon={{ ios: 'wifi.slash', android: 'wifi_off', web: 'wifi_off' }}
			title={copy.pagination.offlineTitle}
			description={copy.pagination.offlineDescription}
		/>
	)
}

export interface LoadingPlaceholderProps {
	/** Shaped like the content, so the layout does not jump when it arrives. */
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

/** Offline notice sized for a section inside a screen (a card, a sheet row). */
export function InlineOfflineState() {
	return (
		<AppText variant='callout' color='textSecondary'>
			{copy.pagination.offlineDescription}
		</AppText>
	)
}

export interface InlineErrorStateProps {
	message: string
	onRetry: () => void
	isRetrying: boolean
}

/** Error with retry sized for a section inside a screen. */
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
