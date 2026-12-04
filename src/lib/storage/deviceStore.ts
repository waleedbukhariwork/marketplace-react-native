import { SQLiteStorage } from 'expo-sqlite/kv-store'
import type { z } from 'zod'

import { appConfig } from '@/config/app'
import { logger } from '@/lib/logger'

/**
 * Versioned: change a key's suffix when its value's shape changes, so old values are ignored.
 * Never secrets or account data (sessions live in SecureStore).
 */
export const deviceKeys = {
	recentSearches: 'catalog.recentSearches.v1',
	buyerCity: 'catalog.buyerCity.v1',
	recentlyViewed: 'catalog.recentlyViewed.v1',
	signedInSession: 'auth.signedInSession.v1',
} as const

export type DeviceKey = (typeof deviceKeys)[keyof typeof deviceKeys]

let storage: SQLiteStorage | null = null

// Opened by the first read or write; each store reads its value when its module first loads.
function open(): SQLiteStorage {
	storage ??= new SQLiteStorage(appConfig.storage.deviceDatabase)
	return storage
}

/**
 * Synchronous so stores can start from it on the first render. Invalid values are removed;
 * a storage failure returns null and the feature works in memory.
 */
export function readDeviceValue<S extends z.ZodType>(
	key: DeviceKey,
	schema: S,
): z.output<S> | null {
	let raw: string | null
	try {
		raw = open().getItemSync(key)
	} catch (error) {
		logger.warn('Device storage unavailable', { key, error: String(error) })
		return null
	}
	if (raw === null) return null

	let parsed: unknown
	try {
		parsed = JSON.parse(raw)
	} catch {
		parsed = undefined
	}
	const result = schema.safeParse(parsed)
	if (result.success) return result.data
	removeDeviceValue(key)
	return null
}

export function writeDeviceValue(key: DeviceKey, value: unknown): void {
	try {
		open().setItemSync(key, JSON.stringify(value))
	} catch (error) {
		logger.error('Device storage write failed', error, { key })
	}
}

export function removeDeviceValue(key: DeviceKey): void {
	try {
		open().removeItemSync(key)
	} catch (error) {
		logger.error('Device storage remove failed', error, { key })
	}
}
