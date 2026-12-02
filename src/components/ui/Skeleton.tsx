import { useEffect, useState } from 'react'
import {
	AccessibilityInfo,
	Animated,
	type DimensionValue,
	type StyleProp,
	type ViewStyle,
} from 'react-native'

import { motion, radius as radii, useTheme } from '@/theme'

export interface SkeletonProps {
	height: DimensionValue
	width?: DimensionValue
	radius?: keyof typeof radii
	style?: StyleProp<ViewStyle>
}

/**
 * Placeholder block shaped like the content it stands in for. Hidden from screen readers:
 * the surrounding loading container announces the busy state once.
 */
export function Skeleton({ height, width = '100%', radius = 'sm', style }: SkeletonProps) {
	const { colors } = useTheme()
	const [opacity] = useState(() => new Animated.Value(1))

	useEffect(() => {
		const pulse = Animated.loop(
			Animated.sequence([
				Animated.timing(opacity, {
					toValue: motion.skeletonMinOpacity,
					duration: motion.skeletonPulseMs,
					useNativeDriver: true,
				}),
				Animated.timing(opacity, {
					toValue: 1,
					duration: motion.skeletonPulseMs,
					useNativeDriver: true,
				}),
			]),
		)
		let active = true
		const applyMotionPreference = (reduceMotion: boolean) => {
			if (!active) return
			if (reduceMotion) {
				pulse.stop()
				opacity.setValue(1)
			} else {
				pulse.start()
			}
		}
		void AccessibilityInfo.isReduceMotionEnabled().then(applyMotionPreference)
		const subscription = AccessibilityInfo.addEventListener(
			'reduceMotionChanged',
			applyMotionPreference,
		)
		return () => {
			active = false
			subscription.remove()
			pulse.stop()
		}
	}, [opacity])

	return (
		<Animated.View
			accessibilityElementsHidden
			importantForAccessibility='no-hide-descendants'
			style={[
				{ width, height, borderRadius: radii[radius], backgroundColor: colors.border, opacity },
				style,
			]}
		/>
	)
}
