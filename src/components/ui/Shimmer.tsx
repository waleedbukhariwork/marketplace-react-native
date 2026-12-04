import { StyleSheet, View } from 'react-native'

import { useReduceMotion, useTheme } from '@/theme'

import { ShimmerSweep } from './ShimmerSweep'

/**
 * A highlight sweeping across its parent, which must clip (`overflow: 'hidden'`); still under
 * "reduce motion". Decorative: the loading container announces the busy state.
 */
export function Shimmer() {
	const { colors } = useTheme()
	const reduceMotion = useReduceMotion()
	if (reduceMotion) return null
	return (
		<View
			pointerEvents='none'
			style={StyleSheet.absoluteFill}
			accessibilityElementsHidden
			importantForAccessibility='no-hide-descendants'
			testID='shimmer'
		>
			<ShimmerSweep gradient={colors.shimmer} />
		</View>
	)
}
