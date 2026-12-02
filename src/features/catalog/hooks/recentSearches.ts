import { useSyncExternalStore } from 'react'
import { z } from 'zod'

import { appConfig } from '@/config/app'
import { deviceKeys, readDeviceValue, writeDeviceValue } from '@/lib/storage/deviceStore'

import { normalizeSearchQuery } from '../schemas/catalogSchemas'

/*
 * The buyer's recent searches, newest first. Device-only by design (plan: search text is never
 * stored on the server); kept across launches in device storage.
 */
const storedSchema = z.array(z.string()).transform((items) =>
	items
		.map((item) => normalizeSearchQuery(item))
		.filter((item): item is string => item !== null)
		.slice(0, appConfig.search.recentMax),
)

let searches: readonly string[] = readDeviceValue(deviceKeys.recentSearches, storedSchema) ?? []
const listeners = new Set<() => void>()

function commit(next: readonly string[]): void {
	searches = next
	writeDeviceValue(deviceKeys.recentSearches, next)
	listeners.forEach((listener) => listener())
}

/** Expects normalised text; the same words in another case replace the older entry. */
export function recordSearch(query: string): void {
	const key = query.toLocaleLowerCase()
	if (searches[0]?.toLocaleLowerCase() === key && searches[0] === query) return
	commit(
		[query, ...searches.filter((item) => item.toLocaleLowerCase() !== key)].slice(
			0,
			appConfig.search.recentMax,
		),
	)
}

export function clearRecentSearches(): void {
	if (searches.length === 0) return
	commit([])
}

function subscribe(listener: () => void): () => void {
	listeners.add(listener)
	return () => listeners.delete(listener)
}

export function useRecentSearches(): readonly string[] {
	return useSyncExternalStore(subscribe, () => searches)
}
