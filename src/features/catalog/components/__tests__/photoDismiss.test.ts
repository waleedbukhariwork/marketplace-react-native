import { appConfig } from '@/config/app'

import { photoDragTransform, shouldDismissPhoto } from '../photoDismiss'

const { distance, velocity, minScale } = appConfig.catalog.photoDismiss

describe('shouldDismissPhoto', () => {
	it('closes once the photo is pulled down to the distance and let go', () => {
		expect(shouldDismissPhoto(distance, 0)).toBe(true)
		expect(shouldDismissPhoto(distance * 2, 0)).toBe(true)
	})

	it('springs back when let go short of the distance without a flick', () => {
		expect(shouldDismissPhoto(distance - 1, 0)).toBe(false)
		expect(shouldDismissPhoto(distance - 1, velocity - 1)).toBe(false)
	})

	it('closes on a downward flick before the distance', () => {
		expect(shouldDismissPhoto(1, velocity)).toBe(true)
	})

	it('keeps the photo when it is flicked back up past the distance', () => {
		expect(shouldDismissPhoto(distance * 2, -velocity)).toBe(false)
		expect(shouldDismissPhoto(distance * 2, -velocity + 1)).toBe(true)
	})

	it('never closes when the photo ends at or above where it started', () => {
		expect(shouldDismissPhoto(0, velocity * 5)).toBe(false)
		expect(shouldDismissPhoto(-distance * 2, velocity * 5)).toBe(false)
	})
})

describe('photoDragTransform', () => {
	it('follows the finger down and shrinks the photo with the pull', () => {
		expect(photoDragTransform(0, 800, false)).toEqual({ offset: 0, scale: 1 })
		expect(photoDragTransform(400, 800, false)).toEqual({
			offset: 400,
			scale: 1 - (1 - minScale) / 2,
		})
		expect(photoDragTransform(1600, 800, false).scale).toBe(minScale)
	})

	it('does not move the photo above where it started', () => {
		expect(photoDragTransform(-50, 800, false)).toEqual({ offset: 0, scale: 1 })
	})

	it('only translates under reduce motion', () => {
		expect(photoDragTransform(400, 800, true)).toEqual({ offset: 400, scale: 1 })
	})

	it('does not scale before the frame is measured', () => {
		expect(photoDragTransform(100, 0, false)).toEqual({ offset: 100, scale: 1 })
	})
})
