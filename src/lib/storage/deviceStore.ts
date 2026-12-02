import { SQLiteStorage } from 'expo-sqlite/kv-store'
import type { z } from 'zod'

import { appConfig } from '@/config/app'
import { logger } from '@/lib/logger'

/**
 * Every value the app keeps on the device, by key. Versioned: change the suffix when a value's
 * shape changes, so an old value is ignored instead of misread. Never store secrets, tokens or
 * account data here (sessions live in SecureStore).
 */
export const deviceKeys = {
	recentSearches: 'catalog.recentSearches.v1',
	buyerCity: 'catalog.buyerCity.v1',
	recentlyViewed: 'catalog.recentlyViewed.v1',
	guestCart: 'cart.guest.v1',
} as const

export type DeviceKey = (typeof deviceKeys)[keyof typeof deviceKeys]

let storage: SQLiteStorage | null = null

// Opened by the first read or write; each store reads its value when its module first loads.
function open(): SQLiteStorage {
	storage ??= new SQLiteStorage(appConfig.storage.deviceDatabase)
	return storage
}

/**
 * The stored value when it still matches `schema`; otherwise null (and an invalid value is
 * removed). Synchronous so stores can start from it on the first render. Storage failures fall
 * back to null: the feature then works in memory for this session.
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
