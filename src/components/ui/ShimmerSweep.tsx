import { useEffect } from 'react'
import { I18nManager, StyleSheet, View, type LayoutChangeEvent } from 'react-native'
import Animated, {
	cancelAnimation,
	Easing,
	useAnimatedStyle,
	useSharedValue,
	withRepeat,
	withSequence,
	withTiming,
} from 'react-native-reanimated'

import { motion } from '@/theme'

// The sweep follows the reading direction.
const DIRECTION = I18nManager.isRTL ? -1 : 1
const SWEEP = { duration: motion.shimmerMs, easing: Easing.inOut(Easing.quad) }

/** The moving highlight (`gradient`, a CSS `linear-gradient`), animated on the UI thread. */
export function ShimmerSweep({ gradient }: { gradient: string }) {
	const width = useSharedValue(0)
	const progress = useSharedValue(0)

	useEffect(() => {
		// Starts at the wall clock's phase, so every placeholder on screen sweeps in step.
		const phase = (Date.now() % motion.shimmerMs) / motion.shimmerMs
		progress.value = phase
		progress.value = withSequence(
			withTiming(1, { ...SWEEP, duration: (1 - phase) * motion.shimmerMs }),
			withRepeat(withSequence(withTiming(0, { duration: 0 }), withTiming(1, SWEEP)), -1),
		)
		return () => cancelAnimation(progress)
	}, [progress])

	const sweep = useAnimatedStyle(() => ({
		transform: [{ translateX: DIRECTION * (progress.value * 2 - 1) * width.value }],
	}))

	return (
		<View
			style={StyleSheet.absoluteFill}
			onLayout={(event: LayoutChangeEvent) => {
				width.value = event.nativeEvent.layout.width
			}}
		>
			<Animated.View style={[StyleSheet.absoluteFill, { backgroundImage: gradient }, sweep]} />
		</View>
	)
}
