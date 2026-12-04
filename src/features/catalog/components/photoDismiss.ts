import { appConfig } from '@/config/app'

const { distance, velocity, minScale } = appConfig.catalog.photoDismiss

/**
 * Whether releasing a photo pulled down closes the viewer. Past the distance it closes unless
 * flicked back up; short of it, only a downward flick closes.
 */
export function shouldDismissPhoto(translationY: number, velocityY: number): boolean {
	'worklet'
	if (translationY <= 0) return false
	if (translationY >= distance) return velocityY > -velocity
	return velocityY >= velocity
}

/** The photo's offset and scale for a pull of `translationY` in a frame `height` tall. */
export function photoDragTransform(translationY: number, height: number, reduceMotion: boolean) {
	'worklet'
	const offset = Math.max(translationY, 0)
	const progress = height > 0 ? Math.min(offset / height, 1) : 0
	return { offset, scale: reduceMotion ? 1 : 1 - (1 - minScale) * progress }
}
