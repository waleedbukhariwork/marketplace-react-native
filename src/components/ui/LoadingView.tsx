import { ActivityIndicator, StyleSheet, View } from 'react-native'

import { copy } from '@/i18n'
import { spacing, useTheme } from '@/theme'

import { AppText } from './AppText'

export interface LoadingViewProps {
	label?: string
	showLabel?: boolean
}

export function LoadingView({ label = copy.common.loading, showLabel = false }: LoadingViewProps) {
	const { colors } = useTheme()
	return (
		<View
			style={[styles.container, { backgroundColor: colors.background }]}
			accessibilityRole='progressbar'
			accessibilityLabel={label}
			testID='loading-view'
		>
			<ActivityIndicator size='large' color={colors.primary} />
			{showLabel ? (
				<AppText variant='callout' color='textSecondary'>
					{label}
				</AppText>
			) : null}
		</View>
	)
}

const styles = StyleSheet.create({
	container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
})
