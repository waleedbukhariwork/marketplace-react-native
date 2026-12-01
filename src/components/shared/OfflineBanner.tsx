import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { InlineMessage } from '@/components/ui'
import { copy } from '@/i18n'
import { useIsOnline } from '@/lib/query/useIsOnline'
import { layout, spacing } from '@/theme'

export function OfflineBanner() {
	const isOnline = useIsOnline()
	const insets = useSafeAreaInsets()
	if (isOnline) return null

	return (
		<View
			pointerEvents='none'
			style={[styles.container, { bottom: insets.bottom + spacing.sm }]}
			testID='offline-banner'
		>
			<InlineMessage tone='error' message={copy.common.offline} />
		</View>
	)
}

const styles = StyleSheet.create({
	container: {
		position: 'absolute',
		start: layout.screenPaddingHorizontal,
		end: layout.screenPaddingHorizontal,
	},
})
