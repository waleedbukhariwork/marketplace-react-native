import { View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native'

import { radius as radii, useTheme } from '@/theme'

import { Shimmer } from './Shimmer'

export interface SkeletonProps {
	height: DimensionValue
	width?: DimensionValue
	radius?: keyof typeof radii
	style?: StyleProp<ViewStyle>
}

/** A shimmering block shaped like the content it stands for; hidden from screen readers. */
export function Skeleton({ height, width = '100%', radius = 'sm', style }: SkeletonProps) {
	const { colors } = useTheme()
	return (
		<View
			accessibilityElementsHidden
			importantForAccessibility='no-hide-descendants'
			style={[
				{
					width,
					height,
					borderRadius: radii[radius],
					backgroundColor: colors.skeleton,
					overflow: 'hidden',
				},
				style,
			]}
		>
			<Shimmer />
		</View>
	)
}
