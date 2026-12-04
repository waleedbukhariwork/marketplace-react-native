import { useState, type ReactNode } from 'react'
import { StyleSheet, type LayoutChangeEvent } from 'react-native'
import {
	GestureDetector,
	useCompetingGestures,
	usePanGesture,
	usePinchGesture,
	useSimultaneousGestures,
	useTapGesture,
} from 'react-native-gesture-handler'
import Animated, {
	useAnimatedStyle,
	useSharedValue,
	withSpring,
	withTiming,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'

import { appConfig } from '@/config/app'
import { useReduceMotion } from '@/theme'

import { photoDragTransform, shouldDismissPhoto } from './photoDismiss'

const { slop } = appConfig.catalog.photoDismiss

export interface ZoomableViewProps {
	children: ReactNode
	maxScale: number
	/** Double-tap zoom level, between 1 and `maxScale`. */
	doubleTapScale: number
	/** True while zoomed in, so the parent can pause paging between photos. */
	onZoomChange: (zoomed: boolean) => void
	/** Called on the JS thread when the photo is pulled down and released past the threshold. */
	onDismiss: () => void
}

/**
 * Pinch, pan and double-tap zoom for one photo, and pull down to close while not zoomed. Runs on
 * the UI thread (Reanimated); the photo can never be dragged out of its frame or below its fit.
 */
export function ZoomableView({
	children,
	maxScale,
	doubleTapScale,
	onZoomChange,
	onDismiss,
}: ZoomableViewProps) {
	const [zoomed, setZoomed] = useState(false)
	const reduceMotion = useReduceMotion()
	const dragY = useSharedValue(0)
	const scale = useSharedValue(1)
	const scaleAtStart = useSharedValue(1)
	const x = useSharedValue(0)
	const y = useSharedValue(0)
	const xAtStart = useSharedValue(0)
	const yAtStart = useSharedValue(0)
	const width = useSharedValue(0)
	const height = useSharedValue(0)

	const reportZoom = (next: boolean) => {
		setZoomed(next)
		onZoomChange(next)
	}

	// Furthest the photo may move from centre at `s` without showing past its edge.
	const clampX = (value: number, s: number) => {
		'worklet'
		const limit = (width.value * (s - 1)) / 2
		return Math.min(Math.max(value, -limit), limit)
	}
	const clampY = (value: number, s: number) => {
		'worklet'
		const limit = (height.value * (s - 1)) / 2
		return Math.min(Math.max(value, -limit), limit)
	}
	const settle = (s: number) => {
		'worklet'
		scale.value = withTiming(s)
		scaleAtStart.value = s
		x.value = withTiming(clampX(x.value, s))
		y.value = withTiming(clampY(y.value, s))
		scheduleOnRN(reportZoom, s > 1)
	}

	const pinch = usePinchGesture({
		onBegin: () => {
			'worklet'
			scaleAtStart.value = scale.value
		},
		onUpdate: (event) => {
			'worklet'
			scale.value = Math.min(Math.max(scaleAtStart.value * event.scale, 1), maxScale)
		},
		onFinalize: () => {
			'worklet'
			settle(scale.value <= 1.01 ? 1 : scale.value)
		},
	})

	// Only while zoomed; otherwise horizontal drags page between photos.
	const pan = usePanGesture({
		enabled: zoomed,
		minPointers: 1,
		onBegin: () => {
			'worklet'
			xAtStart.value = x.value
			yAtStart.value = y.value
		},
		onUpdate: (event) => {
			'worklet'
			x.value = clampX(xAtStart.value + event.translationX, scale.value)
			y.value = clampY(yAtStart.value + event.translationY, scale.value)
		},
	})

	const doubleTap = useTapGesture({
		numberOfTaps: 2,
		onActivate: () => {
			'worklet'
			settle(scale.value > 1 ? 1 : doubleTapScale)
		},
	})

	// Starts only downward (`activeOffsetY` > 0) and fails if the finger first moves sideways, so the
	// pager keeps horizontal swipes. One finger only, so a pinch never closes the viewer.
	const dismiss = usePanGesture({
		enabled: !zoomed,
		maxPointers: 1,
		activeOffsetY: slop,
		failOffsetX: [-slop, slop],
		onUpdate: (event) => {
			'worklet'
			dragY.value = event.translationY
		},
		onDeactivate: (event) => {
			'worklet'
			if (!event.canceled && shouldDismissPhoto(event.translationY, event.velocityY)) {
				scheduleOnRN(onDismiss)
			} else {
				dragY.value = withSpring(0)
			}
		},
	})

	const zoom = useSimultaneousGestures(pinch, pan, doubleTap)
	// The first to start wins, so closing never runs alongside a pinch or a double tap.
	const gesture = useCompetingGestures(dismiss, zoom)

	const animatedStyle = useAnimatedStyle(() => {
		const drag = photoDragTransform(dragY.value, height.value, reduceMotion)
		return {
			transform: [
				{ translateX: x.value },
				{ translateY: y.value + drag.offset },
				{ scale: scale.value * drag.scale },
			],
		}
	})

	const measure = (event: LayoutChangeEvent) => {
		width.set(event.nativeEvent.layout.width)
		height.set(event.nativeEvent.layout.height)
	}

	return (
		<GestureDetector gesture={gesture}>
			<Animated.View style={[styles.fill, animatedStyle]} onLayout={measure}>
				{children}
			</Animated.View>
		</GestureDetector>
	)
}

const styles = StyleSheet.create({
	fill: { flex: 1, justifyContent: 'center' },
})
