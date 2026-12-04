import { useEffect, useEffectEvent, useRef } from 'react'
import { z } from 'zod'

import {
	deviceKeys,
	readDeviceValue,
	removeDeviceValue,
	writeDeviceValue,
} from '@/lib/storage/deviceStore'

import { useAuth } from '../providers/AuthProvider'

const signedInMarkerSchema = z.literal(true)

/**
 * Calls `onSignOut` when a signed-in session ends: in this run, or while the app was closed (seen
 * on the next launch that starts signed out). Mounted at the root, which decides what it clears.
 */
export function useOnSignOut(onSignOut: () => void): void {
	const { status, user } = useAuth()
	const userId = user?.id ?? null
	const previousUserId = useRef(userId)
	const notify = useEffectEvent(onSignOut)

	useEffect(() => {
		const was = previousUserId.current
		previousUserId.current = userId
		if (userId !== null) {
			writeDeviceValue(deviceKeys.signedInSession, true)
			return
		}
		if (status === 'initializing') return
		const hadSession =
			was !== null || readDeviceValue(deviceKeys.signedInSession, signedInMarkerSchema) !== null
		if (!hadSession) return
		notify()
		// Removed only after the cleanup, so one cut short runs again on the next launch.
		removeDeviceValue(deviceKeys.signedInSession)
	}, [userId, status])
}
