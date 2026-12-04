import { useEffect, useState } from 'react'
import { AccessibilityInfo } from 'react-native'

/** The system "reduce motion" setting, following changes while the app is open. */
export function useReduceMotion(): boolean {
	const [reduceMotion, setReduceMotion] = useState(false)
	useEffect(() => {
		let active = true
		void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
			if (active) setReduceMotion(enabled)
		})
		const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion)
		return () => {
			active = false
			subscription.remove()
		}
	}, [])
	return reduceMotion
}
